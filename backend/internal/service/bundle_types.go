package service

import (
	"encoding/json"

	gameModel "questglass/internal/model/game"

	"github.com/google/uuid"
)

// GameSummary 大厅与后台展示的游戏摘要信息
type GameSummary struct {
	ID             uuid.UUID                 `json:"id"`
	Slug           string                    `json:"slug"`
	Title          string                    `json:"title"`
	Subtitle       string                    `json:"subtitle"`
	Description    string                    `json:"description"`
	Platforms      string                    `json:"platforms"`
	CoverURL       string                    `json:"coverUrl"`
	Status         string                    `json:"status"`
	SortOrder      int                       `json:"sortOrder"`
	ThemeConfig    gameModel.ThemeConfig     `json:"themeConfig"`
	ModulesConfig  gameModel.ModulesConfig   `json:"modulesConfig"`
	StateAxes      []gameModel.StateAxisConfig `json:"stateAxes"`
	ContentVersion     int                         `json:"contentVersion"`
	SeedVersion        int                         `json:"seedVersion,omitempty"`
	HasBuiltInSeed     bool                        `json:"hasBuiltInSeed,omitempty"`
	BuiltInSeedVersion int                         `json:"builtInSeedVersion,omitempty"`
	HasSeedUpdate      bool                        `json:"hasSeedUpdate,omitempty"`
	Counts             GameResourceCounts          `json:"counts"`
}

type GameResourceCounts struct {
	Chapters     int64 `json:"chapters"`
	Tasks        int64 `json:"tasks"`
	Collectibles int64 `json:"collectibles"`
	Trophies     int64 `json:"trophies"`
	Eggs         int64 `json:"eggs"`
}

// GameMetaBundle 单个游戏的完整元数据（用于 GameBundle 及管理后台保存）
type GameMetaBundle struct {
	ID             uuid.UUID                   `json:"id,omitempty"`
	Slug           string                      `json:"slug" minLength:"1" maxLength:"64"`
	Title          string                      `json:"title" minLength:"1" maxLength:"128"`
	Subtitle       string                      `json:"subtitle,omitempty"`
	Description    string                      `json:"description,omitempty"`
	Platforms      string                      `json:"platforms,omitempty"`
	CoverURL       string                      `json:"coverUrl,omitempty"`
	Status         string                      `json:"status,omitempty"`
	SortOrder      int                         `json:"sortOrder,omitempty"`
	ThemeConfig    gameModel.ThemeConfig       `json:"themeConfig,omitempty"`
	ModulesConfig  gameModel.ModulesConfig     `json:"modulesConfig,omitempty"`
	StateAxes      []gameModel.StateAxisConfig `json:"stateAxes" required:"false"`
	RuleMeta       map[string]any              `json:"ruleMeta,omitempty"`
	ContentVersion int                         `json:"contentVersion,omitempty"`
}

type ChapterCheckpoint struct {
	Title     string `json:"title"`
	Detail    string `json:"detail"`
	SourceURL string `json:"sourceUrl,omitempty"`
}

type ChapterItem struct {
	ID           uuid.UUID          `json:"id,omitempty"`
	Key          string             `json:"key"`
	Title        string             `json:"title"`
	Subtitle     string             `json:"subtitle,omitempty"`
	Summary      string             `json:"summary,omitempty"`
	Kind         string             `json:"kind,omitempty"`
	SideAfterKey string             `json:"sideAfterKey,omitempty"`
	SideReq      string             `json:"sideReq,omitempty"`
	Defer        bool               `json:"defer,omitempty"`
	UnlockNextOn string             `json:"unlockNextOn,omitempty"`
	MapAreaKey   string             `json:"mapAreaKey,omitempty"`
	SourceURL    string             `json:"sourceUrl,omitempty"`
	AreaKeys     []string           `json:"areaKeys,omitempty"`
	Checkpoint   *ChapterCheckpoint `json:"checkpoint,omitempty"`
	SortOrder    int                `json:"sortOrder,omitempty"`
}

type AreaItem struct {
	ID              uuid.UUID `json:"id,omitempty"`
	Key             string    `json:"key"`
	Title           string    `json:"title"`
	EnglishTitle    string    `json:"englishTitle,omitempty"`
	Summary         string    `json:"summary,omitempty"`
	FirstChapterKey string    `json:"firstChapterKey,omitempty"`
	Age             string    `json:"age,omitempty"`
	Req             string    `json:"req,omitempty"`
	ChildReq        string    `json:"childReq,omitempty"`
	AdultReq        string    `json:"adultReq,omitempty"`
	RevealReq       string    `json:"revealReq,omitempty"`
	SortOrder       int       `json:"sortOrder,omitempty"`
}

type CapabilityItem struct {
	ID              uuid.UUID `json:"id,omitempty"`
	Key             string    `json:"key"`
	Name            string    `json:"name"`
	FirstChapterKey string    `json:"firstChapterKey,omitempty"`
	Category        string    `json:"category,omitempty"`
	SortOrder       int       `json:"sortOrder,omitempty"`
}

type CategoryItem struct {
	ID                uuid.UUID `json:"id,omitempty"`
	Key               string    `json:"key"`
	Title             string    `json:"title"`
	Mode              string    `json:"mode,omitempty"`
	TargetCount       int       `json:"targetCount,omitempty"`
	MaxCount          int       `json:"maxCount,omitempty"`
	DefaultVisible    bool      `json:"defaultVisible,omitempty"`
	Relevant          bool      `json:"relevant,omitempty"`
	ParentCategoryKey string    `json:"parentCategoryKey,omitempty"`
	LinkedTrophyKey   string    `json:"linkedTrophyKey,omitempty"`
	SortOrder         int       `json:"sortOrder,omitempty"`
}

type CollectibleItem struct {
	ID           uuid.UUID `json:"id,omitempty"`
	Key          string    `json:"key"`
	CategoryKey  string    `json:"categoryKey"`
	AreaKey      string    `json:"areaKey,omitempty"`
	ChapterKey   string    `json:"chapterKey,omitempty"`
	Title        string    `json:"title,omitempty"`
	EnglishTitle string    `json:"englishTitle,omitempty"`
	TypeLabel    string    `json:"typeLabel,omitempty"`
	Hint         string    `json:"hint,omitempty"`
	Age          string    `json:"age,omitempty"`
	Period       string    `json:"period,omitempty"`
	Req          string    `json:"req,omitempty"`
	ChildReq     string    `json:"childReq,omitempty"`
	AdultReq     string    `json:"adultReq,omitempty"`
	AbilityKey   string    `json:"abilityKey,omitempty"`
	IsMissable   bool      `json:"isMissable,omitempty"`
	SourceURL    string    `json:"sourceUrl,omitempty"`
	SortOrder    int       `json:"sortOrder,omitempty"`
}

type TaskItem struct {
	ID           uuid.UUID      `json:"id,omitempty"`
	Key          string         `json:"key"`
	ChapterKey   string         `json:"chapterKey"`
	AreaKey      string         `json:"areaKey,omitempty"`
	TaskType     string         `json:"taskType,omitempty"`
	Title        string         `json:"title"`
	Introduction string         `json:"introduction,omitempty"`
	Hint         string         `json:"hint,omitempty"`
	SourceURL    string         `json:"sourceUrl,omitempty"`
	IsMissable   bool           `json:"isMissable,omitempty"`
	RulePayload  map[string]any `json:"rulePayload,omitempty"`
	SortOrder    int            `json:"sortOrder,omitempty"`
}

type TrophyItem struct {
	ID         uuid.UUID `json:"id,omitempty"`
	Key        string    `json:"key"`
	Number     int       `json:"number,omitempty"`
	Title      string    `json:"title"`
	GroupKey   string    `json:"groupKey,omitempty"`
	GroupLabel string    `json:"groupLabel,omitempty"`
	Hint       string    `json:"hint,omitempty"`
	IsHidden   bool      `json:"isHidden,omitempty"`
	SourceURL  string    `json:"sourceUrl,omitempty"`
	SortOrder  int       `json:"sortOrder,omitempty"`
}

type ExternalLink struct {
	Label string `json:"label"`
	URL   string `json:"url"`
}

type EggItem struct {
	ID           uuid.UUID      `json:"id,omitempty"`
	Key          string         `json:"key"`
	ProgressKey  string         `json:"progressKey,omitempty"`
	ChapterKey   string         `json:"chapterKey,omitempty"`
	Title        string         `json:"title"`
	Region       string         `json:"region,omitempty"`
	Status       string         `json:"status,omitempty"`
	Introduction string         `json:"introduction,omitempty"`
	Reward       string         `json:"reward,omitempty"`
	Deadline     string         `json:"deadline,omitempty"`
	Trigger      string         `json:"trigger,omitempty"`
	Deadlines    []string       `json:"deadlines,omitempty"`
	TrophyKeys   []string       `json:"trophyKeys,omitempty"`
	Sources      []ExternalLink `json:"sources,omitempty"`
	SortOrder    int            `json:"sortOrder,omitempty"`
}

type GuideItem struct {
	ID        uuid.UUID      `json:"id,omitempty"`
	Key       string         `json:"key"`
	Section   string         `json:"section,omitempty"`
	Title     string         `json:"title"`
	Content   string         `json:"content,omitempty"`
	Links     []ExternalLink `json:"links,omitempty"`
	SortOrder int            `json:"sortOrder,omitempty"`
}

// GameBundle 完整的单款游戏攻略数据包（用于前台渲染、种子自动导入、后台整包导入导出）
type GameBundle struct {
	Game         GameMetaBundle    `json:"game"`
	Chapters     []ChapterItem     `json:"chapters" required:"false"`
	Areas        []AreaItem        `json:"areas" required:"false"`
	Capabilities []CapabilityItem  `json:"capabilities" required:"false"`
	Categories   []CategoryItem    `json:"categories" required:"false"`
	Collectibles []CollectibleItem `json:"collectibles" required:"false"`
	Tasks        []TaskItem        `json:"tasks" required:"false"`
	Trophies     []TrophyItem      `json:"trophies" required:"false"`
	Eggs         []EggItem         `json:"eggs" required:"false"`
	Guides       []GuideItem       `json:"guides" required:"false"`
}

func marshalJSONString(v any, fallback string) string {
	if v == nil {
		return fallback
	}
	b, err := json.Marshal(v)
	if err != nil {
		return fallback
	}
	return string(b)
}

func unmarshalJSON[T any](raw string, fallback T) T {
	if raw == "" {
		return fallback
	}
	var out T
	if err := json.Unmarshal([]byte(raw), &out); err != nil {
		return fallback
	}
	return out
}
