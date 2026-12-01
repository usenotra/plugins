import { describeNotraError, NotraApiError } from "@notra-plugins/core/errors";
import {
  CryptoError,
  DatabaseError,
  InvalidForm,
  NotConnected,
  PlatformApiError,
  ProjectNotFound,
  SiteNotFound,
  TrackingUnavailable,
} from "../errors";
import { PLATFORM_LABELS } from "../constants/app";

export function errorMessage(error: unknown) {
  if (error instanceof NotraApiError) {
    return describeNotraError(error);
  }
  if (error instanceof NotConnected) {
    return "Connect a Notra API key first.";
  }
  if (error instanceof ProjectNotFound) {
    return "That project no longer exists in Notra.";
  }
  if (error instanceof SiteNotFound) {
    return "This site isn't connected anymore. Open Notra again from your site's dashboard.";
  }
  if (error instanceof TrackingUnavailable) {
    return "This Notra project has no web analytics key yet. Finish its setup in Notra, then try again.";
  }
  if (error instanceof InvalidForm) {
    return error.message;
  }
  if (error instanceof PlatformApiError) {
    const platform = PLATFORM_LABELS[error.platform];
    if (error.status === 401 || error.status === 403) {
      return `${platform} didn't allow this. Reinstall the app to grant the missing permission.`;
    }
    if (error.status === 429) {
      return `${platform} is rate limiting requests. Try again in a minute.`;
    }
    return `${platform} returned an error: ${error.message}`;
  }
  if (error instanceof CryptoError || error instanceof DatabaseError) {
    return "Something went wrong on our side. Try again in a minute.";
  }
  return "Something went wrong. Try again in a minute.";
}
