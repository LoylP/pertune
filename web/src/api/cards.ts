import { client, settle } from "./client";
import type { components } from "./schema";

type Schemas = components["schemas"];
export type Brief = Schemas["BriefWish"];
export type Card = Schemas["CardView"];
export type Kind = Schemas["Kind"];
export type Library = Schemas["Library"];
export type Need = Schemas["Need"];
export type NewProfile = Schemas["NewProfile"];
export type Pair = Schemas["Pair"];
export type Picked = Schemas["Picked"];
export type Profile = Schemas["ProfileView"];
export type Story = Schemas["StoryView"];
export type Today = Schemas["Today"];

const one = (card_id: number) => ({ params: { path: { card_id } } });

export const cards = {
  /** `atOnce` does not wait for the AI to write. */
  today: (atOnce = false) =>
    settle(client.GET("/api/today", { params: { query: atOnce ? { at_once: true } : {} } })),
  renew: () => settle(client.POST("/api/today")),
  library: () => settle(client.GET("/api/library")),
  mark: (id: number, mark: Schemas["MarkChange"]["mark"], on = true) =>
    settle(client.POST("/api/cards/{card_id}/mark", { ...one(id), body: { mark, on } })),
  get: (id: number) => settle(client.GET("/api/cards/{card_id}", one(id))),
  /** News of any source, as a card, so everything a card can do works there too. */
  open: (link: string) => settle(client.POST("/api/cards", { body: { link } })),
  brief: (id: number, body: Brief) =>
    settle(client.POST("/api/cards/{card_id}/brief", { ...one(id), body })),
  profile: () => settle(client.GET("/api/profile")),
  pairs: () => settle(client.GET("/api/profile/pairs")),
  saveProfile: (body: NewProfile) => settle(client.PUT("/api/profile", { body })),
  forget: () => settle(client.DELETE("/api/profile")),
};
