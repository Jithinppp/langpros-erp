// Hand-written DB types matching supabase/migrations/0001_schema.sql.
// Regenerate later with `supabase gen types typescript` once the CLI is available.

export type Role = "INV" | "PM" | "TECH";
export type AssetKind = "serialized" | "bulk" | "kit";
export type Ownership = "owned" | "subrental" | "client";
export type AssetStatus = "available" | "checked_out" | "in_repair" | "retired";
export type Condition = "excellent" | "good" | "fair" | "poor";
export type MaintType = "repair" | "service" | "inspection" | "safety_test";
export type Frequency = "daily" | "weekly" | "monthly" | "quarterly" | "yearly";
export type ProjectStatus =
  | "draft"
  | "confirmed"
  | "prep"
  | "on_site"
  | "completed"
  | "cancelled";

// Runtime lists for validation (the types above are the source of truth).
export const ASSET_KINDS: AssetKind[] = ["serialized", "bulk", "kit"];
export const ASSET_STATUSES: AssetStatus[] = [
  "available",
  "checked_out",
  "in_repair",
  "retired",
];
export const CONDITIONS: Condition[] = ["excellent", "good", "fair", "poor"];
export const OWNERSHIPS: Ownership[] = ["owned", "subrental", "client"];
export const MAINT_TYPES: MaintType[] = [
  "repair",
  "service",
  "inspection",
  "safety_test",
];
export const FREQUENCIES: Frequency[] = [
  "daily",
  "weekly",
  "monthly",
  "quarterly",
  "yearly",
];

export type Category = {
  id: string;
  parent_id: string | null;
  name: string;
  code: string | null;
  created_at: string;
  updated_at: string;
};

export type Model = {
  id: string;
  category_id: string;
  name: string;
  make: string | null;
  description: string | null;
  specs: Record<string, unknown>;
  weight_kg: number | null;
  dimensions: string | null;
  image_url: string | null;
  manual_url: string | null;
  replacement_cost: number | null;
  custom_fields: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type Location = {
  id: string;
  parent_id: string | null;
  name: string;
  created_at: string;
  updated_at: string;
};

export type Asset = {
  id: string;
  model_id: string | null;
  kind: AssetKind;
  name: string | null;
  asset_tag: string | null;
  serial_number: string | null;
  quantity: number;
  min_stock: number;
  status: AssetStatus;
  condition: Condition;
  ownership: Ownership;
  location_id: string | null;
  parent_kit_id: string | null;
  purchase_date: string | null;
  purchase_cost: number | null;
  vendor: string | null;
  invoice_no: string | null;
  case_number: string | null;
  warranty_until: string | null;
  notes: string | null;
  custom_fields: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type AssetImage = {
  id: string;
  asset_id: string;
  storage_path: string;
  is_primary: boolean;
  sort_order: number;
  created_at: string;
};

export type ProjectType = {
  id: string;
  name: string;
  code: string;
  created_at: string;
};

export type Project = {
  id: string;
  job_id: string;
  project_type_id: string | null;
  client: string | null;
  event_name: string | null;
  load_in_date: string | null;
  load_out_date: string | null;
  venue: string | null;
  hall_name: string | null;
  address: string | null;
  city: string | null;
  postcode: string | null;
  lat: number | null;
  lng: number | null;
  status: ProjectStatus;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type ProjectItem = {
  id: string;
  project_id: string;
  asset_id: string;
  quantity: number;
  notes: string | null;
  created_at: string;
};

export type Checkout = {
  id: string;
  asset_id: string;
  project_id: string | null;
  user_id: string | null;
  checked_out_at: string | null;
  checked_in_at: string | null;
  condition_out: Condition | null;
  condition_in: Condition | null;
  notes: string | null;
  created_at: string;
};

export type MaintenanceSchedule = {
  id: string;
  asset_id: string;
  name: string;
  type: MaintType;
  frequency: Frequency;
  interval: number;
  last_done_date: string | null;
  next_due_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type MaintenanceRecord = {
  id: string;
  asset_id: string;
  schedule_id: string | null;
  type: MaintType;
  date: string;
  cost: number | null;
  performed_by: string | null;
  description: string | null;
  created_at: string;
};

export type LogEntry = {
  id: string;
  actor_id: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  created_at: string;
};

export type Profile = {
  id: string;
  full_name: string | null;
  role: Role;
  created_at: string;
  updated_at: string;
};

// Numbered units that keep their own table so they never show up in Assets.
export type NumberedUnit = {
  id: string;
  model_id: string;
  code: string;
  serial_number: string | null;
  location_id: string | null;
  status: AssetStatus;
  notes: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

type Relationship = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne?: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};

type Table<Row, Rels extends Relationship[] = []> = {
  Row: Row;
  // Loose on write: nullable columns accept null, required columns accept
  // string; a precise generated Insert/Update split isn't worth hand-writing.
  Insert: Record<string, unknown>;
  Update: Record<string, unknown>;
  Relationships: Rels;
};

export interface Database {
  public: {
    Tables: {
      categories: Table<Category>;
      models: Table<Model>;
      locations: Table<Location>;
      assets: Table<
        Asset,
        [
          {
            foreignKeyName: "assets_model_id_fkey";
            columns: ["model_id"];
            referencedRelation: "models";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "assets_location_id_fkey";
            columns: ["location_id"];
            referencedRelation: "locations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "assets_parent_kit_id_fkey";
            columns: ["parent_kit_id"];
            referencedRelation: "assets";
            referencedColumns: ["id"];
          },
        ]
      >;
      asset_images: Table<AssetImage>;
      project_types: Table<ProjectType>;
      projects: Table<Project>;
      project_items: Table<ProjectItem>;
      checkouts: Table<Checkout>;
      maintenance_schedules: Table<
        MaintenanceSchedule,
        [
          {
            foreignKeyName: "maintenance_schedules_asset_id_fkey";
            columns: ["asset_id"];
            referencedRelation: "assets";
            referencedColumns: ["id"];
          },
        ]
      >;
      maintenance_records: Table<
        MaintenanceRecord,
        [
          {
            foreignKeyName: "maintenance_records_asset_id_fkey";
            columns: ["asset_id"];
            referencedRelation: "assets";
            referencedColumns: ["id"];
          },
        ]
      >;
      logs: Table<LogEntry>;
      profiles: Table<Profile>;
      numbered_units: Table<
        NumberedUnit,
        [
          {
            foreignKeyName: "numbered_units_model_id_fkey";
            columns: ["model_id"];
            referencedRelation: "models";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "numbered_units_location_id_fkey";
            columns: ["location_id"];
            referencedRelation: "locations";
            referencedColumns: ["id"];
          },
        ]
      >;
    };
    Views: Record<string, never>;
    Functions: {
      next_asset_tag: {
        Args: Record<string, never>;
        Returns: number;
      };
      next_numbered_unit_numbers: {
        Args: { p_category: string; p_count: number };
        Returns: number[];
      };
      checkout_asset: {
        Args: { p_asset: string; p_condition: Condition; p_notes: string | null };
        Returns: string;
      };
      checkin_asset: {
        Args: {
          p_checkout: string;
          p_condition: Condition;
          p_notes: string | null;
        };
        Returns: string;
      };
    };
    Enums: {
      role: Role;
      asset_kind: AssetKind;
      ownership: Ownership;
      asset_status: AssetStatus;
      condition: Condition;
      maint_type: MaintType;
      frequency: Frequency;
      project_status: ProjectStatus;
    };
  };
}
