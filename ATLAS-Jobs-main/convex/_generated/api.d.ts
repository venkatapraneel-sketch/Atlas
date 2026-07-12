/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as applications from "../applications.js";
import type * as career from "../career.js";
import type * as companies from "../companies.js";
import type * as company_intelligence from "../company_intelligence.js";
import type * as company_registry from "../company_registry.js";
import type * as discovery_queue from "../discovery_queue.js";
import type * as ingestionRuns from "../ingestionRuns.js";
import type * as ingestion_runs from "../ingestion_runs.js";
import type * as job_matches from "../job_matches.js";
import type * as jobs from "../jobs.js";
import type * as matching from "../matching.js";
import type * as migration from "../migration.js";
import type * as processingJobs from "../processingJobs.js";
import type * as profiles from "../profiles.js";
import type * as resumes from "../resumes.js";
import type * as source_health from "../source_health.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  applications: typeof applications;
  career: typeof career;
  companies: typeof companies;
  company_intelligence: typeof company_intelligence;
  company_registry: typeof company_registry;
  discovery_queue: typeof discovery_queue;
  ingestionRuns: typeof ingestionRuns;
  ingestion_runs: typeof ingestion_runs;
  job_matches: typeof job_matches;
  jobs: typeof jobs;
  matching: typeof matching;
  migration: typeof migration;
  processingJobs: typeof processingJobs;
  profiles: typeof profiles;
  resumes: typeof resumes;
  source_health: typeof source_health;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
