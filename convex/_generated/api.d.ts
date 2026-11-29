/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";
import type * as applications from "../applications.js";
import type * as campaigns from "../campaigns.js";
import type * as credentials from "../credentials.js";
import type * as crons from "../crons.js";
import type * as emailSender from "../emailSender.js";
import type * as emailTemplate from "../emailTemplate.js";
import type * as lib_crypto from "../lib/crypto.js";
import type * as lib_emailFormat from "../lib/emailFormat.js";
import type * as lib_server from "../lib/server.js";
import type * as rateLimit from "../rateLimit.js";
import type * as resumes from "../resumes.js";
import type * as users from "../users.js";

/**
 * A utility for referencing Convex functions in your app's API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
declare const fullApi: ApiFromModules<{
  applications: typeof applications;
  campaigns: typeof campaigns;
  credentials: typeof credentials;
  crons: typeof crons;
  emailSender: typeof emailSender;
  emailTemplate: typeof emailTemplate;
  "lib/crypto": typeof lib_crypto;
  "lib/emailFormat": typeof lib_emailFormat;
  "lib/server": typeof lib_server;
  rateLimit: typeof rateLimit;
  resumes: typeof resumes;
  users: typeof users;
}>;
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;
