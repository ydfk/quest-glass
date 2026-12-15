package game

import (
	"questglass/internal/model/base"
)

const (
	StatusDraft     = "draft"
	StatusPublished = "published"
	StatusHidden    = "hidden"
)

// ThemeConfig 游戏专属视觉主题与纹样配置
type ThemeConfig struct {
	PrimaryColor      string `json:"primaryColor,omitempty"`
	SecondaryColor    string `json:"secondaryColor,omitempty"`
	BgColor           string `json:"bgColor,omitempty"`
	PanelColor        string `json:"panelColor,omitempty"`
	RaisedColor       string `json:"raisedColor,omitempty"`
	BorderColor       string `json:"borderColor,omitempty"`
	HeroGradient      string `json:"heroGradient,omitempty"`
	Motif             string `json:"motif,omitempty"`
	GlowA             string `json:"glowA,omitempty"`
	GlowB             string `json:"glowB,omitempty"`
	BadgeSVG          string `json:"badgeSvg,omitempty"`
	InteractiveMapURL string `json:"interactiveMapUrl,omitempty"`
}

// ModulesConfig 控制单款游戏开启的功能视图模块
type ModulesConfig struct {
	Route       bool `json:"route"`
	Tasks       bool `json:"tasks"`
	Collections bool `json:"collections"`
	Trophies    bool `json:"trophies"`
	Eggs        bool `json:"eggs"`
	Gear        bool `json:"gear"`
	Guides      bool `json:"guides"`
}

// StateAxisOption 游戏状态轴可选项（如时之笛的少年/成年）
type StateAxisOption struct {
	Value string `json:"value"`
	Label string `json:"label"`
}

// StateAxisConfig 游戏状态轴定义，支持前端动态切换世界状态
type StateAxisConfig struct {
	Key              string            `json:"key"`
	Label            string            `json:"label"`
	UnlockCapability string            `json:"unlockCapability,omitempty"`
	DefaultValue     string            `json:"defaultValue,omitempty"`
	Options          []StateAxisOption `json:"options,omitempty"`
}

// Game 游戏主表：控制上架状态、大厅展示排序、主题色及开启模块
type Game struct {
	base.BaseModel
	Slug              string `gorm:"uniqueIndex;size:64;not null" json:"slug"`
	Title             string `gorm:"size:128;not null" json:"title"`
	Subtitle          string `gorm:"size:128" json:"subtitle"`
	Description       string `gorm:"type:text" json:"description"`
	Platforms         string `gorm:"size:128" json:"platforms"`
	CoverURL          string `gorm:"size:512" json:"coverUrl"`
	Status            string `gorm:"size:20;default:draft;index" json:"status"`
	SortOrder         int    `gorm:"default:0;index" json:"sortOrder"`
	ThemeConfigJSON   string `gorm:"type:text" json:"themeConfigJson"`
	ModulesConfigJSON string `gorm:"type:text" json:"modulesConfigJson"`
	StateAxesJSON     string `gorm:"type:text" json:"stateAxesJson"`
	RuleMetaJSON      string `gorm:"type:text" json:"ruleMetaJson"`
	ContentVersion    int    `gorm:"default:1" json:"contentVersion"`
}
