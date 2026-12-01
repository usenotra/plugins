import { describeNotraError, NotraApiError } from "@notra-plugins/core/errors";
import {
  FramerError,
  MissingPermission,
  NotConnected,
  ProjectNotFound,
  SyncError,
  TrackingUnavailable,
} from "../errors";

export function errorMessage(error: unknown) {
  if (error instanceof NotraApiError) {
    return describeNotraError(error);
  }
  if (error instanceof NotConnected) {
    return "Connect your Notra account first.";
  }
  if (error instanceof ProjectNotFound) {
    return "That Notra project no longer exists. Pick another one.";
  }
  if (error instanceof TrackingUnavailable) {
    return "Web analytics isn't turned on for this Notra workspace yet.";
  }
  if (error instanceof MissingPermission) {
    return `You don't have permission to ${error.action} in this project. Ask a project editor to do it.`;
  }
  if (error instanceof SyncError) {
    return error.message;
  }
  if (error instanceof FramerError) {
    return `Framer couldn't ${error.operation}. Check the console for details.`;
  }
  return error instanceof Error ? error.message : "Something went wrong.";
}
