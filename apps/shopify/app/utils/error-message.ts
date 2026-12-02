import { describeNotraError, NotraApiError, NotraOAuthError } from "@notra-ecommerce/core/errors";
import {
  CryptoError,
  DatabaseError,
  InvalidForm,
  InvalidSessionToken,
  ProjectNotFound,
  ShopifyGraphqlError,
  ShopNotConnected,
} from "../errors";

export function errorMessage(error: unknown) {
  if (error instanceof NotraApiError) {
    return describeNotraError(error);
  }
  if (error instanceof NotraOAuthError) {
    return error.rejected ? "Your Notra sign-in expired. Connect again in Settings." : error.message;
  }
  if (error instanceof ShopNotConnected) {
    return "Connect your Notra workspace in Settings first.";
  }
  if (error instanceof ProjectNotFound) {
    return "That project no longer exists in Notra.";
  }
  if (error instanceof InvalidForm || error instanceof InvalidSessionToken) {
    return error.message;
  }
  if (error instanceof ShopifyGraphqlError) {
    return `Shopify returned an error: ${error.message}`;
  }
  if (error instanceof CryptoError || error instanceof DatabaseError) {
    return "Something went wrong on our side. Try again in a minute.";
  }
  return "Something went wrong. Try again in a minute.";
}
