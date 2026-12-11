import "server-only";
import { neon } from "@neondatabase/serverless";

export const sql = neon(process.env.DATABASE_URL!);

/** Postgres numerics arrive as strings; this makes them numbers. */
export const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

export type InputField = {
  key: string;
  label: string;
  type: "image" | "text" | "video";
  placeholder?: string;
  optional?: boolean;
};

export type SpaceRow = {
  id: number;
  slug: string;
  creator_id: number;
  parent_space_id: number | null;
  name: string;
  category: string;
  description: string;
  cover_image_id: string | null;
  kind: "image" | "video";
  inputs_json: InputField[];
  prompt_template: string;
  shot_list: string[];
  output_count: number;
  aspect: "square" | "wide";
  model_id: string;
  base_credits: number;
  fee_pct: number;
  similarity_score: number;
  similarity_band: "original" | "lineage" | "derivative";
  original_space_id: number | null;
  monetised: boolean;
  published_at: Date;
};

export function toSpace(r: Record<string, unknown>): SpaceRow {
  return {
    ...(r as unknown as SpaceRow),
    base_credits: num(r.base_credits),
    fee_pct: num(r.fee_pct),
    similarity_score: num(r.similarity_score),
    published_at: new Date(r.published_at as string),
  };
}

export type CreatorRow = {
  id: number;
  email: string | null;
  name: string | null;
  handle: string | null;
  avatar_url: string | null;
  niche: string | null;
  referral_code: string;
  onboarded: boolean;
  created_at: Date;
};

export type GuestRow = {
  id: string;
  created_at: Date;
  referred_by: number | null;
  free_credits: number;
  bought_credits: number;
  flagged: boolean;
  linked_creator_id: number | null;
};

export function toGuest(r: Record<string, unknown>): GuestRow {
  return {
    ...(r as unknown as GuestRow),
    free_credits: num(r.free_credits),
    bought_credits: num(r.bought_credits),
    created_at: new Date(r.created_at as string),
  };
}

export const imgUrl = (id: string | null | undefined) => (id ? `/api/img/${id}` : null);
