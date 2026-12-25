import { client, settle } from "./client";
import type { components } from "./schema";

type Schemas = components["schemas"];
export type Card = Schemas["CardView"];
export type Need = Schemas["Need"];
export type OldCard = Schemas["OldCard"];
export type OldNews = Schemas["OldNews"];
export type Profile = Schemas["ProfileView"];
export type Today = Schemas["Today"];

export const cards = {
  today: () => settle(client.GET("/api/today")),
  /** What earlier versions kept. */
  old: () => settle(client.GET("/api/old/news")),
  mark: (card_id: number, mark: Schemas["MarkChange"]["mark"], on = true) =>
    settle(client.POST("/api/cards/{card_id}/mark", { params: { path: { card_id } }, body: { mark, on } })),
  profile: () => settle(client.GET("/api/profile")),
  saveProfile: (body: Schemas["NewProfile"]) => settle(client.PUT("/api/profile", { body })),
  forget: () => settle(client.DELETE("/api/profile")),
};
