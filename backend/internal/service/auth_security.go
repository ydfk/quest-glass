package service

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"math/big"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"time"

	"questglass/pkg/logger"

	"github.com/google/uuid"
)

const (
	captchaAlphabet      = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
	captchaLength        = 4
	captchaTTL           = 5 * time.Minute
	maxCaptchaStore      = 10000
	loginLockThreshold   = 5
	loginCaptchaTrigger  = 3
	loginLockDuration    = 15 * time.Minute
	loginFailureWindow   = 15 * time.Minute
	registerShortWindow  = 10 * time.Minute
	registerShortLimit   = 5
	registerDailyWindow  = 24 * time.Hour
	registerDailyLimit   = 15
	loginWindow          = 5 * time.Minute
	loginLimit           = 15
	captchaWindow        = 5 * time.Minute
	captchaLimit         = 30
	passwordChangeWindow = 10 * time.Minute
	passwordChangeLimit  = 10
)

var (
	ErrCaptchaRequired = errors.New("请先完成人机验证")
	ErrCaptchaInvalid  = errors.New("人机验证未通过或已过期，请刷新重试")

	usernamePattern  = regexp.MustCompile(`^[a-zA-Z0-9_-]{3,32}$`)
	reservedUsernames = map[string]struct{}{
		"root":          {},
		"system":        {},
		"administrator": {},
		"superuser":     {},
		"null":          {},
		"undefined":     {},
	}

	turnstileVerifyURL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
	turnstileClient    = &http.Client{Timeout: 5 * time.Second}
)

// BuiltinCaptchaChallenge 内置 SVG 图形验证码响应
type BuiltinCaptchaChallenge struct {
	ID               string `json:"id"`
	ImageDataURL     string `json:"imageDataUrl"`
	ExpiresInSeconds int    `json:"expiresInSeconds"`
}

type captchaEntry struct {
	code      string
	expiresAt time.Time
}

type failureRecord struct {
	count       int
	windowStart time.Time
	lockedUntil time.Time
}

type rateRecord struct {
	hits []time.Time
}

type authSecurityManager struct {
	mu           sync.Mutex
	captchas     map[string]captchaEntry
	userFailures map[string]failureRecord
	ipFailures   map[string]failureRecord
	rateBuckets  map[string]*rateRecord
}

func newAuthSecurityManager() *authSecurityManager {
	return &authSecurityManager{
		captchas:     make(map[string]captchaEntry),
		userFailures: make(map[string]failureRecord),
		ipFailures:   make(map[string]failureRecord),
		rateBuckets:  make(map[string]*rateRecord),
	}
}

var defaultSecurity = newAuthSecurityManager()

// ResetAuthSecurityForTest 重置内存限流、锁定与验证码状态（仅供测试调用）
func ResetAuthSecurityForTest() {
	defaultSecurity.mu.Lock()
	defer defaultSecurity.mu.Unlock()
	defaultSecurity.captchas = make(map[string]captchaEntry)
	defaultSecurity.userFailures = make(map[string]failureRecord)
	defaultSecurity.ipFailures = make(map[string]failureRecord)
	defaultSecurity.rateBuckets = make(map[string]*rateRecord)
}

// SetTurnstileVerifyURLForTest 替换 Turnstile 校验地址并返回恢复函数（仅供测试调用）
func SetTurnstileVerifyURLForTest(endpoint string) func() {
	prev := turnstileVerifyURL
	turnstileVerifyURL = endpoint
	return func() {
		turnstileVerifyURL = prev
	}
}

// PeekCaptchaAnswerForTest 获取内存验证码明文答案（仅供测试调用）
func PeekCaptchaAnswerForTest(id string) (string, bool) {
	defaultSecurity.mu.Lock()
	defer defaultSecurity.mu.Unlock()
	entry, ok := defaultSecurity.captchas[strings.TrimSpace(id)]
	if !ok || time.Now().After(entry.expiresAt) {
		return "", false
	}
	return entry.code, true
}

// ValidateRegisterUsername 校验注册用户名格式与保留词拦截
func ValidateRegisterUsername(username string) error {
	trimmed := strings.TrimSpace(username)
	if !usernamePattern.MatchString(trimmed) {
		return errors.New("用户名需为 3~32 位字母、数字、下划线或短横线")
	}
	if _, reserved := reservedUsernames[strings.ToLower(trimmed)]; reserved {
		return errors.New("该用户名为系统保留名称，请更换")
	}
	return nil
}

// ResolveClientIP 安全提取客户端真实 IP：仅当连接来源属于受信任代理时才读取转发头
func ResolveClientIP(remoteAddr, cfConnectingIP, xForwardedFor, xRealIP, trustedProxiesRaw string) string {
	remoteIP := normalizeIP(remoteAddr)
	if remoteIP == "" {
		remoteIP = "127.0.0.1"
	}

	if !isTrustedProxy(remoteIP, trustedProxiesRaw) {
		return remoteIP
	}

	if candidate := firstValidIP(cfConnectingIP); candidate != "" {
		return candidate
	}
	for _, part := range strings.Split(xForwardedFor, ",") {
		if candidate := firstValidIP(part); candidate != "" {
			return candidate
		}
	}
	if candidate := firstValidIP(xRealIP); candidate != "" {
		return candidate
	}
	return remoteIP
}

func normalizeIP(raw string) string {
	val := strings.TrimSpace(raw)
	if val == "" {
		return ""
	}
	if host, _, err := net.SplitHostPort(val); err == nil {
		val = host
	}
	ip := net.ParseIP(strings.Trim(val, "[]"))
	if ip == nil {
		return ""
	}
	return ip.String()
}

func firstValidIP(raw string) string {
	return normalizeIP(raw)
}

func isTrustedProxy(remoteIP, trustedProxiesRaw string) bool {
	if strings.TrimSpace(trustedProxiesRaw) == "" {
		return false
	}
	parsedRemote := net.ParseIP(remoteIP)
	if parsedRemote == nil {
		return false
	}
	for _, item := range strings.Split(trustedProxiesRaw, ",") {
		rule := strings.TrimSpace(item)
		if rule == "" {
			continue
		}
		if rule == "*" {
			return true
		}
		if strings.Contains(rule, "/") {
			if _, cidr, err := net.ParseCIDR(rule); err == nil && cidr.Contains(parsedRemote) {
				return true
			}
			continue
		}
		if ip := net.ParseIP(rule); ip != nil && ip.Equal(parsedRemote) {
			return true
		}
	}
	return false
}

// CheckRegisterRateLimit 校验注册请求 IP 限流（10 分钟最多 5 次、24 小时最多 15 次）
func CheckRegisterRateLimit(ip string) (bool, int) {
	if ok, retry := defaultSecurity.allowSliding("reg10m:"+ip, registerShortWindow, registerShortLimit); !ok {
		return false, retry
	}
	return defaultSecurity.allowSliding("reg24h:"+ip, registerDailyWindow, registerDailyLimit)
}

// CheckLoginRateLimit 校验登录请求 IP 限流（5 分钟最多 15 次）
func CheckLoginRateLimit(ip string) (bool, int) {
	return defaultSecurity.allowSliding("login5m:"+ip, loginWindow, loginLimit)
}

// CheckCaptchaRateLimit 校验获取验证码接口 IP 限流（5 分钟最多 30 次）
func CheckCaptchaRateLimit(ip string) (bool, int) {
	return defaultSecurity.allowSliding("captcha5m:"+ip, captchaWindow, captchaLimit)
}

// CheckPasswordChangeRateLimit 校验修改密码 IP 限流（10 分钟最多 10 次）
func CheckPasswordChangeRateLimit(ip string) (bool, int) {
	return defaultSecurity.allowSliding("pwd10m:"+ip, passwordChangeWindow, passwordChangeLimit)
}

func (m *authSecurityManager) allowSliding(key string, window time.Duration, limit int) (bool, int) {
	now := time.Now()
	cutoff := now.Add(-window)

	m.mu.Lock()
	defer m.mu.Unlock()

	rec, ok := m.rateBuckets[key]
	if !ok {
		rec = &rateRecord{}
		m.rateBuckets[key] = rec
	}

	filtered := rec.hits[:0]
	for _, ts := range rec.hits {
		if ts.After(cutoff) {
			filtered = append(filtered, ts)
		}
	}
	rec.hits = filtered

	if len(rec.hits) >= limit {
		wait := int(rec.hits[0].Add(window).Sub(now).Seconds()) + 1
		if wait < 1 {
			wait = 1
		}
		return false, wait
	}

	rec.hits = append(rec.hits, now)
	return true, 0
}

// CheckLoginLockout 检查账号是否处于暴力破解保护锁定期
func CheckLoginLockout(username string) (bool, int) {
	norm := strings.ToLower(strings.TrimSpace(username))
	if norm == "" {
		return false, 0
	}

	now := time.Now()
	defaultSecurity.mu.Lock()
	defer defaultSecurity.mu.Unlock()

	rec, ok := defaultSecurity.userFailures[norm]
	if !ok {
		return false, 0
	}
	if rec.lockedUntil.After(now) {
		wait := int(rec.lockedUntil.Sub(now).Seconds()) + 1
		if wait < 1 {
			wait = 1
		}
		return true, wait
	}
	if !rec.lockedUntil.IsZero() && !rec.lockedUntil.After(now) {
		delete(defaultSecurity.userFailures, norm)
	}
	return false, 0
}

// NeedLoginCaptcha 判断当前 IP 或账号失败次数是否已触发登录人机校验
func NeedLoginCaptcha(ip, username string) bool {
	now := time.Now()
	normUser := strings.ToLower(strings.TrimSpace(username))
	normIP := strings.TrimSpace(ip)

	defaultSecurity.mu.Lock()
	defer defaultSecurity.mu.Unlock()

	if normUser != "" {
		if rec, ok := defaultSecurity.userFailures[normUser]; ok &&
			now.Sub(rec.windowStart) <= loginFailureWindow &&
			rec.count >= loginCaptchaTrigger {
			return true
		}
	}
	if normIP != "" {
		if rec, ok := defaultSecurity.ipFailures[normIP]; ok &&
			now.Sub(rec.windowStart) <= loginFailureWindow &&
			rec.count >= loginCaptchaTrigger {
			return true
		}
	}
	return false
}

// RecordLoginFailure 记录一次失败尝试并返回账号累计次数、是否刚锁定及是否需要人机验证
func RecordLoginFailure(ip, username string) (userCount int, lockedNow bool, needCaptcha bool) {
	now := time.Now()
	normUser := strings.ToLower(strings.TrimSpace(username))
	normIP := strings.TrimSpace(ip)

	defaultSecurity.mu.Lock()
	defer defaultSecurity.mu.Unlock()

	var ipCount int
	if normIP != "" {
		rec := defaultSecurity.ipFailures[normIP]
		if rec.windowStart.IsZero() || now.Sub(rec.windowStart) > loginFailureWindow {
			rec = failureRecord{count: 1, windowStart: now}
		} else {
			rec.count++
		}
		defaultSecurity.ipFailures[normIP] = rec
		ipCount = rec.count
	}

	if normUser != "" {
		rec := defaultSecurity.userFailures[normUser]
		if rec.windowStart.IsZero() || now.Sub(rec.windowStart) > loginFailureWindow {
			rec = failureRecord{count: 1, windowStart: now}
		} else {
			rec.count++
		}
		if rec.count >= loginLockThreshold {
			rec.lockedUntil = now.Add(loginLockDuration)
			lockedNow = true
		}
		defaultSecurity.userFailures[normUser] = rec
		userCount = rec.count
	}

	needCaptcha = userCount >= loginCaptchaTrigger || ipCount >= loginCaptchaTrigger
	return userCount, lockedNow, needCaptcha
}

// ClearLoginFailures 登录成功后清理失败与锁定计数
func ClearLoginFailures(ip, username string) {
	normUser := strings.ToLower(strings.TrimSpace(username))
	normIP := strings.TrimSpace(ip)

	defaultSecurity.mu.Lock()
	defer defaultSecurity.mu.Unlock()
	if normUser != "" {
		delete(defaultSecurity.userFailures, normUser)
	}
	if normIP != "" {
		delete(defaultSecurity.ipFailures, normIP)
	}
}

// GenerateBuiltinCaptcha 生成 4 位内置深色系 SVG 图形验证码（零外部依赖）
func GenerateBuiltinCaptcha() (BuiltinCaptchaChallenge, error) {
	code, err := randomCaptchaCode(captchaLength)
	if err != nil {
		return BuiltinCaptchaChallenge{}, err
	}
	svg, err := buildCaptchaSVG(code)
	if err != nil {
		return BuiltinCaptchaChallenge{}, err
	}

	id := uuid.NewString()
	now := time.Now()

	defaultSecurity.mu.Lock()
	for k, entry := range defaultSecurity.captchas {
		if now.After(entry.expiresAt) {
			delete(defaultSecurity.captchas, k)
		}
	}
	if len(defaultSecurity.captchas) >= maxCaptchaStore {
		for k := range defaultSecurity.captchas {
			delete(defaultSecurity.captchas, k)
			if len(defaultSecurity.captchas) < maxCaptchaStore {
				break
			}
		}
	}
	defaultSecurity.captchas[id] = captchaEntry{
		code:      code,
		expiresAt: now.Add(captchaTTL),
	}
	defaultSecurity.mu.Unlock()

	dataURL := "data:image/svg+xml;base64," + base64.StdEncoding.EncodeToString([]byte(svg))
	return BuiltinCaptchaChallenge{
		ID:               id,
		ImageDataURL:     dataURL,
		ExpiresInSeconds: int(captchaTTL.Seconds()),
	}, nil
}

// VerifyBuiltinCaptcha 一次性校验内置图形验证码，无论对错均立即销毁该 ID 防重放
func VerifyBuiltinCaptcha(id, code string) bool {
	trimmedID := strings.TrimSpace(id)
	trimmedCode := strings.TrimSpace(code)
	if trimmedID == "" || trimmedCode == "" {
		return false
	}

	now := time.Now()
	defaultSecurity.mu.Lock()
	entry, ok := defaultSecurity.captchas[trimmedID]
	delete(defaultSecurity.captchas, trimmedID)
	defaultSecurity.mu.Unlock()

	if !ok || now.After(entry.expiresAt) {
		return false
	}
	return strings.EqualFold(entry.code, trimmedCode)
}

// VerifyTurnstileToken 向 Cloudflare Turnstile 服务端接口核验 Token
func VerifyTurnstileToken(ctx context.Context, token, remoteIP, secretKey string) (bool, error) {
	trimmedToken := strings.TrimSpace(token)
	trimmedSecret := strings.TrimSpace(secretKey)
	if trimmedToken == "" || trimmedSecret == "" {
		return false, nil
	}

	form := url.Values{}
	form.Set("secret", trimmedSecret)
	form.Set("response", trimmedToken)
	if strings.TrimSpace(remoteIP) != "" {
		form.Set("remoteip", strings.TrimSpace(remoteIP))
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, turnstileVerifyURL, strings.NewReader(form.Encode()))
	if err != nil {
		return false, err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	resp, err := turnstileClient.Do(req)
	if err != nil {
		logger.Warn("Turnstile 校验请求失败: %v", err)
		return false, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		logger.Warn("Turnstile 校验接口返回异常状态码: %d", resp.StatusCode)
		return false, fmt.Errorf("turnstile status %d", resp.StatusCode)
	}

	var result struct {
		Success    bool     `json:"success"`
		ErrorCodes []string `json:"error-codes"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		logger.Warn("Turnstile 校验响应解析失败: %v", err)
		return false, err
	}
	if !result.Success {
		logger.Warn("Turnstile 人机校验未通过 (ip=%s, errorCodes=%v)", remoteIP, result.ErrorCodes)
	}
	return result.Success, nil
}

// VerifyHumanChallenge 根据当前系统配置的生效方案核验内置图形验证码或 Turnstile
func VerifyHumanChallenge(ctx context.Context, captchaID, captchaCode, turnstileToken, remoteIP string) error {
	_, effective, _, secretKey := GetCaptchaConfig()
	switch effective {
	case "off":
		return nil
	case "turnstile":
		if strings.TrimSpace(turnstileToken) == "" {
			return ErrCaptchaRequired
		}
		ok, err := VerifyTurnstileToken(ctx, turnstileToken, remoteIP, secretKey)
		if err != nil || !ok {
			return ErrCaptchaInvalid
		}
		return nil
	default: // "builtin"
		if strings.TrimSpace(captchaID) == "" || strings.TrimSpace(captchaCode) == "" {
			return ErrCaptchaRequired
		}
		if !VerifyBuiltinCaptcha(captchaID, captchaCode) {
			return ErrCaptchaInvalid
		}
		return nil
	}
}

func randomCaptchaCode(n int) (string, error) {
	buf := make([]byte, n)
	max := big.NewInt(int64(len(captchaAlphabet)))
	for i := range n {
		idx, err := rand.Int(rand.Reader, max)
		if err != nil {
			return "", err
		}
		buf[i] = captchaAlphabet[idx.Int64()]
	}
	return string(buf), nil
}

func cryptoIntRange(minVal, maxVal int) (int, error) {
	span := maxVal - minVal + 1
	if span <= 1 {
		return minVal, nil
	}
	v, err := rand.Int(rand.Reader, big.NewInt(int64(span)))
	if err != nil {
		return minVal, err
	}
	return minVal + int(v.Int64()), nil
}

func buildCaptchaSVG(code string) (string, error) {
	palette := []string{"#38bdf8", "#a9e4d5", "#e1c38a", "#ff9eb5", "#c4b5fd"}
	var sb strings.Builder
	sb.WriteString(`<svg xmlns="http://www.w3.org/2000/svg" width="144" height="44" viewBox="0 0 144 44">`)
	sb.WriteString(`<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0d172a"/><stop offset="100%" stop-color="#19233c"/></linearGradient></defs>`)
	sb.WriteString(`<rect width="144" height="44" rx="10" fill="url(#bg)"/>`)

	// 干扰线
	for i := range 4 {
		x1, _ := cryptoIntRange(0, 40)
		y1, _ := cryptoIntRange(4, 40)
		x2, _ := cryptoIntRange(100, 144)
		y2, _ := cryptoIntRange(4, 40)
		color := palette[i%len(palette)]
		sb.WriteString(fmt.Sprintf(`<line x1="%d" y1="%d" x2="%d" y2="%d" stroke="%s" stroke-opacity="0.35" stroke-width="1.3"/>`, x1, y1, x2, y2, color))
	}

	// 干扰噪点
	for i := range 14 {
		cx, _ := cryptoIntRange(6, 138)
		cy, _ := cryptoIntRange(5, 39)
		color := palette[i%len(palette)]
		sb.WriteString(fmt.Sprintf(`<circle cx="%d" cy="%d" r="1.2" fill="%s" fill-opacity="0.4"/>`, cx, cy, color))
	}

	// 验证码字符
	for idx, ch := range code {
		x := 22 + idx*28
		y, _ := cryptoIntRange(28, 34)
		rot, _ := cryptoIntRange(-18, 18)
		colorIdx, _ := cryptoIntRange(0, len(palette)-1)
		color := palette[colorIdx]
		sb.WriteString(fmt.Sprintf(
			`<text x="%d" y="%d" fill="%s" font-family="ui-monospace,Consolas,monospace" font-size="22" font-weight="800" text-anchor="middle" transform="rotate(%d %d %d)">%s</text>`,
			x, y, color, rot, x, y, html.EscapeString(string(ch)),
		))
	}
	sb.WriteString(`</svg>`)
	return sb.String(), nil
}
