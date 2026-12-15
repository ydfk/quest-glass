package game

import (
	"questglass/internal/model/base"

	"github.com/google/uuid"
)

// GameChapter 章节或路线阶段表（兼容时之笛主/支线阶段与 GTA6 章节及章末转场存档提醒）
type GameChapter struct {
	base.BaseModel
	GameID         uuid.UUID `gorm:"type:char(36);not null;index:idx_chapter_game_key,unique" json:"gameId"`
	Key            string    `gorm:"size:64;not null;index:idx_chapter_game_key,unique" json:"key"`
	Title          string    `gorm:"size:128;not null" json:"title"`
	Subtitle       string    `gorm:"size:160" json:"subtitle"`
	Summary        string    `gorm:"type:text" json:"summary"`
	Kind           string    `gorm:"size:20;default:main" json:"kind"` // main | side
	SideAfterKey   string    `gorm:"size:64" json:"sideAfterKey"`
	SideReq        string    `gorm:"size:256" json:"sideReq"`
	Defer          bool      `gorm:"default:false" json:"defer"`
	UnlockNextOn   string    `gorm:"size:64" json:"unlockNextOn"`
	MapAreaKey     string    `gorm:"size:64" json:"mapAreaKey"`
	SourceURL      string    `gorm:"size:512" json:"sourceUrl"`
	AreaKeysJSON   string    `gorm:"type:text" json:"areaKeysJson"`
	CheckpointJSON string    `gorm:"type:text" json:"checkpointJson"`
	SortOrder      int       `gorm:"default:0;index" json:"sortOrder"`
}

// GameArea 地图区域表（支持中英双语、首次解锁阶段与前置可达规则）
type GameArea struct {
	base.BaseModel
	GameID          uuid.UUID `gorm:"type:char(36);not null;index:idx_area_game_key,unique" json:"gameId"`
	Key             string    `gorm:"size:64;not null;index:idx_area_game_key,unique" json:"key"`
	Title           string    `gorm:"size:128;not null" json:"title"`
	EnglishTitle    string    `gorm:"size:128" json:"englishTitle"`
	Summary         string    `gorm:"type:text" json:"summary"`
	FirstChapterKey string    `gorm:"size:64" json:"firstChapterKey"`
	Age             string    `gorm:"size:8" json:"age"`
	Req             string    `gorm:"size:256" json:"req"`
	ChildReq        string    `gorm:"size:256" json:"childReq"`
	AdultReq        string    `gorm:"size:256" json:"adultReq"`
	RevealReq       string    `gorm:"size:256" json:"revealReq"`
	SortOrder       int       `gorm:"default:0;index" json:"sortOrder"`
}

// GameCapability 道具、乐曲与条件字典（用于前端实时推导收集与任务可达性）
type GameCapability struct {
	base.BaseModel
	GameID          uuid.UUID `gorm:"type:char(36);not null;index:idx_cap_game_key,unique" json:"gameId"`
	Key             string    `gorm:"size:64;not null;index:idx_cap_game_key,unique" json:"key"`
	Name            string    `gorm:"size:128;not null" json:"name"`
	FirstChapterKey string    `gorm:"size:64" json:"firstChapterKey"`
	Category        string    `gorm:"size:64" json:"category"`
	SortOrder       int       `gorm:"default:0;index" json:"sortOrder"`
}

// GameCollectibleCategory 收集类别与 100% 完成度指标定义
type GameCollectibleCategory struct {
	base.BaseModel
	GameID            uuid.UUID `gorm:"type:char(36);not null;index:idx_cat_game_key,unique" json:"gameId"`
	Key               string    `gorm:"size:64;not null;index:idx_cat_game_key,unique" json:"key"`
	Title             string    `gorm:"size:128;not null" json:"title"`
	Mode              string    `gorm:"size:32;default:point_check" json:"mode"` // point_check | manual_counter
	TargetCount       int       `gorm:"default:0" json:"targetCount"`
	MaxCount          int       `gorm:"default:0" json:"maxCount"`
	DefaultVisible    bool      `gorm:"default:true" json:"defaultVisible"`
	Relevant          bool      `gorm:"default:true" json:"relevant"`
	ParentCategoryKey string    `gorm:"size:64" json:"parentCategoryKey"`
	LinkedTrophyKey   string    `gorm:"size:64" json:"linkedTrophyKey"`
	SortOrder         int       `gorm:"default:0;index" json:"sortOrder"`
}

// GameCollectible 具体收集点位表
type GameCollectible struct {
	base.BaseModel
	GameID       uuid.UUID `gorm:"type:char(36);not null;index:idx_col_game_key,unique" json:"gameId"`
	Key          string    `gorm:"size:96;not null;index:idx_col_game_key,unique" json:"key"`
	CategoryKey  string    `gorm:"size:64;index" json:"categoryKey"`
	AreaKey      string    `gorm:"size:64;index" json:"areaKey"`
	ChapterKey   string    `gorm:"size:64;index" json:"chapterKey"`
	Title        string    `gorm:"size:160" json:"title"`
	EnglishTitle string    `gorm:"size:160" json:"englishTitle"`
	TypeLabel    string    `gorm:"size:64" json:"typeLabel"`
	Hint         string    `gorm:"type:text" json:"hint"`
	Age          string    `gorm:"size:8" json:"age"`
	Period       string    `gorm:"size:16" json:"period"` // d | n | dawn
	Req          string    `gorm:"size:256" json:"req"`
	ChildReq     string    `gorm:"size:256" json:"childReq"`
	AdultReq     string    `gorm:"size:256" json:"adultReq"`
	AbilityKey   string    `gorm:"size:64" json:"abilityKey"`
	IsMissable   bool      `gorm:"default:false" json:"isMissable"`
	SourceURL    string    `gorm:"size:512" json:"sourceUrl"`
	SortOrder    int       `gorm:"default:0;index" json:"sortOrder"`
}

// GameTask 主线、支线、推荐与收集任务表
type GameTask struct {
	base.BaseModel
	GameID          uuid.UUID `gorm:"type:char(36);not null;index:idx_task_game_key,unique" json:"gameId"`
	Key             string    `gorm:"size:96;not null;index:idx_task_game_key,unique" json:"key"`
	ChapterKey      string    `gorm:"size:64;index" json:"chapterKey"`
	AreaKey         string    `gorm:"size:64;index" json:"areaKey"`
	TaskType        string    `gorm:"size:32;default:story;index" json:"taskType"` // story | side | recommended | collect
	Title           string    `gorm:"size:160;not null" json:"title"`
	Introduction    string    `gorm:"type:text" json:"introduction"`
	Hint            string    `gorm:"type:text" json:"hint"`
	SourceURL       string    `gorm:"size:512" json:"sourceUrl"`
	IsMissable      bool      `gorm:"default:false;index" json:"isMissable"`
	RulePayloadJSON string    `gorm:"type:text" json:"rulePayloadJson"`
	SortOrder       int       `gorm:"default:0;index" json:"sortOrder"`
}

// GameTrophy 奖杯与成就表
type GameTrophy struct {
	base.BaseModel
	GameID     uuid.UUID `gorm:"type:char(36);not null;index:idx_trophy_game_key,unique" json:"gameId"`
	Key        string    `gorm:"size:64;not null;index:idx_trophy_game_key,unique" json:"key"`
	Number     int       `gorm:"default:0" json:"number"`
	Title      string    `gorm:"size:160;not null" json:"title"`
	GroupKey   string    `gorm:"size:64;index" json:"groupKey"`
	GroupLabel string    `gorm:"size:64" json:"groupLabel"`
	Hint       string    `gorm:"type:text" json:"hint"`
	IsHidden   bool      `gorm:"default:false" json:"isHidden"`
	SourceURL  string    `gorm:"size:512" json:"sourceUrl"`
	SortOrder  int       `gorm:"default:0;index" json:"sortOrder"`
}

// GameEasterEgg 彩蛋任务与隐藏奖励表
type GameEasterEgg struct {
	base.BaseModel
	GameID         uuid.UUID `gorm:"type:char(36);not null;index:idx_egg_game_key,unique" json:"gameId"`
	Key            string    `gorm:"size:96;not null;index:idx_egg_game_key,unique" json:"key"`
	ProgressKey    string    `gorm:"size:96" json:"progressKey"`
	ChapterKey     string    `gorm:"size:64;index" json:"chapterKey"`
	Title          string    `gorm:"size:160;not null" json:"title"`
	Region         string    `gorm:"size:128" json:"region"`
	Status         string    `gorm:"size:32;default:unknown" json:"status"` // limited | revisit | unknown
	Introduction   string    `gorm:"type:text" json:"introduction"`
	Reward         string    `gorm:"type:text" json:"reward"`
	Deadline       string    `gorm:"type:text" json:"deadline"`
	Trigger        string    `gorm:"type:text" json:"trigger"`
	DeadlinesJSON  string    `gorm:"type:text" json:"deadlinesJson"`
	TrophyKeysJSON string    `gorm:"type:text" json:"trophyKeysJson"`
	SourcesJSON    string    `gorm:"type:text" json:"sourcesJson"`
	SortOrder      int       `gorm:"default:0;index" json:"sortOrder"`
}

// GameGuide 游戏技巧、白金路线指引与攻略来源卡片表
type GameGuide struct {
	base.BaseModel
	GameID    uuid.UUID `gorm:"type:char(36);not null;index:idx_guide_game_key,unique" json:"gameId"`
	Key       string    `gorm:"size:96;not null;index:idx_guide_game_key,unique" json:"key"`
	Section   string    `gorm:"size:32;index" json:"section"` // tips | sources | roadmap | custom
	Title     string    `gorm:"size:160;not null" json:"title"`
	Content   string    `gorm:"type:text" json:"content"`
	LinksJSON string    `gorm:"type:text" json:"linksJson"`
	SortOrder int       `gorm:"default:0;index" json:"sortOrder"`
}
