import type { GameBundle } from "@/types/game";

// 只采用攻略中明确配置的关联，避免把主任务的剧情奖杯算到每件随手收集品上。
export function getLinkedImpact(bundle: GameBundle, key: string) {
  const meta = bundle.game.ruleMeta;
  const egg = bundle.eggs.find((entry) => entry.key === key || entry.progressKey === key);
  const progressKey = egg?.progressKey || key;
  const collectible = bundle.collectibles.find((entry) => entry.key === progressKey);
  const category = collectible && bundle.categories.find((c) => c.key === collectible.categoryKey);
  const goal = category && meta?.categoryGoalLinks?.[category.key];
  const rule = bundle.tasks.find((task) => task.key === key)?.rulePayload;
  const affectsTrophy = Boolean(
    category?.linkedTrophyKey ||
    goal?.trophyKey ||
    (goal && bundle.categories.find((c) => c.key === goal.categoryKey)?.linkedTrophyKey) ||
    egg?.trophyKeys?.length ||
    rule?.relatedTrophyKeys?.length ||
    rule?.autoGrantTrophyKeys?.length ||
    (rule?.strangerGroup && rule.strangerGroup === meta?.strangerTrophy?.trophyKey) ||
    meta?.bundleTrophyRules?.some(
      (group) =>
        group.taskKeys?.includes(key) ||
        group.collectibleKeys?.includes(progressKey) ||
        group.eggKeys?.includes(egg?.key || key) ||
        group.eggKeys?.includes(progressKey)
    )
  );
  const affectsEnding = Boolean(
    rule?.affectsEnding ||
    bundle.tasks.some(({ rulePayload }) => {
      if (!rulePayload?.affectsEnding) return false;
      const points = rulePayload.preCheckAlert?.points;
      return points?.includes(progressKey) || (egg && points?.includes(egg.key));
    })
  );
  return { affectsTrophy, affectsEnding };
}
