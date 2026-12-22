import "server-only";
import { getEnv } from "@/server/infra/env";

export type FeatureFlags = {
  printPreferences: boolean;
  poster: boolean;
  realtime: boolean;
  team: boolean;
  admin: boolean;
};

export function getFeatureFlags(): FeatureFlags {
  const env = getEnv();
  return {
    printPreferences: env.FEATURE_PRINT_PREFERENCES,
    poster: env.FEATURE_POSTER,
    realtime: env.FEATURE_REALTIME,
    team: env.FEATURE_TEAM,
    admin: env.FEATURE_ADMIN,
  };
}
