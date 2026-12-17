declare global {
  namespace App {
    interface Locals {
      user?: import("better-auth").User;
      session?: import("better-auth").Session;
    }
  }
}
export {};
