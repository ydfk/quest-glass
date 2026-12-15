package service

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestResolveClientIP(t *testing.T) {
	// 非受信任代理直连时应忽略伪造转发头
	got := ResolveClientIP("198.51.100.12:54321", "1.1.1.1", "8.8.8.8", "9.9.9.9", "127.0.0.1,10.0.0.0/8")
	if got != "198.51.100.12" {
		t.Fatalf("expected direct remote ip when untrusted, got %q", got)
	}

	// 来自受信任 CIDR 反代时优先解析 CF-Connecting-IP / X-Forwarded-For
	gotCF := ResolveClientIP("10.2.3.4:1234", "203.0.113.9", "198.51.100.2, 10.2.3.4", "", "10.0.0.0/8")
	if gotCF != "203.0.113.9" {
		t.Fatalf("expected CF-Connecting-IP, got %q", gotCF)
	}

	gotXFF := ResolveClientIP("127.0.0.1:8080", "", "203.0.113.45, 127.0.0.1", "", "127.0.0.1")
	if gotXFF != "203.0.113.45" {
		t.Fatalf("expected X-Forwarded-For ip, got %q", gotXFF)
	}
}

func TestValidateRegisterUsername(t *testing.T) {
	if err := ValidateRegisterUsername("link_01"); err != nil {
		t.Fatalf("expected valid username, got %v", err)
	}
	for _, bad := range []string{"ab", "bad user", "中文名", "root", "System"} {
		if err := ValidateRegisterUsername(bad); err == nil {
			t.Fatalf("expected error for invalid/reserved username %q", bad)
		}
	}
}

func TestBuiltinCaptchaOneTimeLifecycle(t *testing.T) {
	ResetAuthSecurityForTest()
	challenge, err := GenerateBuiltinCaptcha()
	if err != nil {
		t.Fatalf("generate captcha: %v", err)
	}
	if !strings.HasPrefix(challenge.ImageDataURL, "data:image/svg+xml;base64,") {
		t.Fatalf("unexpected imageDataUrl: %s", challenge.ImageDataURL)
	}
	answer, ok := PeekCaptchaAnswerForTest(challenge.ID)
	if !ok || len(answer) != captchaLength {
		t.Fatalf("unexpected peek answer: %q ok=%v", answer, ok)
	}

	// 不区分大小写且一次校验后失效（防重放）
	if !VerifyBuiltinCaptcha(challenge.ID, strings.ToLower(answer)) {
		t.Fatal("expected valid captcha verification")
	}
	if VerifyBuiltinCaptcha(challenge.ID, answer) {
		t.Fatal("expected captcha replay to fail")
	}
}

func TestTurnstileVerifyToken(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_ = r.ParseForm()
		success := r.FormValue("secret") == "test-secret" && r.FormValue("response") == "good-token"
		_ = json.NewEncoder(w).Encode(map[string]any{"success": success})
	}))
	defer srv.Close()

	restore := SetTurnstileVerifyURLForTest(srv.URL)
	defer restore()

	ok, err := VerifyTurnstileToken(context.Background(), "good-token", "1.2.3.4", "test-secret")
	if err != nil || !ok {
		t.Fatalf("expected Turnstile success, ok=%v err=%v", ok, err)
	}
	badOK, err := VerifyTurnstileToken(context.Background(), "bad-token", "1.2.3.4", "test-secret")
	if err != nil || badOK {
		t.Fatalf("expected Turnstile rejection, ok=%v err=%v", badOK, err)
	}
}
