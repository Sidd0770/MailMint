import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Recover email jobs whose send action died mid-way.
crons.interval("sweep stuck email jobs", { minutes: 10 }, internal.campaigns.sweepStuckJobs, {});

export default crons;
