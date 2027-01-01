// Hand-written DB types matching supabase/migrations/0001_schema.sql.
// Regenerate later with `supabase gen types typescript` once the CLI is available.

export type Role = "INV" | "PM" | "PM-INV" | "TECH" | "ADMIN";
export type AssetKind = "serialized" | "bulk";
export type Ownership = "owned" | "subrental" | "client";
export type AssetStatus =
  | "available"
  | "checked_out"
  | "in_repair"
  | "retired"
  | "missing";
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
export const ASSET_KINDS: AssetKind[] = ["serialized", "bulk"];
export const ASSET_STATUSES: AssetStatus[] = [
  "available",
  "checked_out",
  "in_repair",
  "retired",
  "missing",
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
  sort_order: number;
  deleted_at: string | null;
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
  day_rate: number | null;
  week_rate: number | null;
  custom_fields: Record<string, unknown>;
  is_numbered: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Location = {
  id: string;
  parent_id: string | null;
  name: string;
  deleted_at: string | null;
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
  barcode: string | null;
  supplier_serial: string | null;
  quantity: number;
  min_stock: number;
  status: AssetStatus;
  condition: Condition;
  ownership: Ownership;
  location_id: string | null;
  purchase_id: string | null;
  purchase_cost: number | null;
  case_number: string | null;
  warranty_until: string | null;
  notes: string | null;
  custom_fields: Record<string, unknown>;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type SupplierContact = {
  name: string | null;
  phone: string | null;
  role: string | null;
};

export type Supplier = {
  id: string;
  name: string;
  contacts: SupplierContact[];
  website: string | null;
  email: string | null;
  notes: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type SubrentInventory = {
  id: string;
  model_id: string;
  quantity: number;
  rental_rate: number | null;
  supplier_id: string | null;
  industry_details: string | null;
  status: string;
  deleted_at: string | null;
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
  description: string | null;
  deleted_at: string | null;
  created_at: string;
};

export type ClientContact = {
  name: string | null;
  phone: string | null;
};

export type Client = {
  id: string;
  name: string;
  contacts: ClientContact[];
  website: string | null;
  email: string | null;
  notes: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Venue = {
  id: string;
  name: string;
  address: string | null;
  gmap_url: string | null;
  passes_required: boolean;
  ppe_required: boolean;
  contact: string | null;
  phone: string | null;
  notes: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Project = {
  id: string;
  job_id: string;
  project_type_id: string | null;
  client_id: string | null;
  event_name: string | null;
  event_start_date: string | null;
  event_end_date: string | null;
  load_in_date: string | null;
  load_out_date: string | null;
  gmap_url: string | null;
  venue_id: string | null;
  venue: string | null;
  hall_name: string | null;
  address: string | null;
  city: string | null;
  postcode: string | null;
  lat: number | null;
  lng: number | null;
  status: ProjectStatus;
  color: string | null;
  notes: string | null;
  created_by: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ProjectItem = {
  id: string;
  project_id: string;
  asset_id: string | null;
  model_id: string | null;
  case_id: string | null;
  kit_id: string | null;
  supplier_id: string | null;
  quantity: number;
  subrent: boolean;
  notes: string | null;
  created_at: string;
};

export type ProjectAssignment = {
  id: string;
  project_id: string;
  user_id: string;
  created_at: string;
};

export type Purchase = {
  id: string;
  supplier_id: string | null;
  invoice_no: string | null;
  purchase_date: string | null;
  total_cost: number | null;
  created_at: string;
  updated_at: string;
};

export type UnitCase = {
  id: string;
  code: string;
  name: string;
  notes: string | null;
  location_id: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Checkout = {
  id: string;
  asset_id: string | null;
  unit_id: string | null;
  model_id: string | null;
  project_id: string | null;
  user_id: string | null;
  quantity: number | null;
  quantity_in: number | null;
  checked_out_at: string | null;
  checked_in_at: string | null;
  missing_at: string | null;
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

export type RoleFeature = {
  id: string;
  role: Role;
  feature: string;
  enabled: boolean;
  created_at: string;
  updated_at: string;
};

export type Profile = {
  id: string;
  full_name: string | null;
  role: Role;
  created_at: string;
  updated_at: string;
};

export type StockMovement = {
  id: string;
  asset_id: string;
  delta: number;
  reason: string;
  note: string | null;
  created_by: string | null;
  created_at: string;
};

export type DamageReport = {
  id: string;
  asset_id: string;
  project_id: string | null;
  note: string;
  cost: number | null;
  created_by: string | null;
  created_at: string;
};

export type ProjectGearRequestStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "withdrawn";

export type ProjectGearRequest = {
  id: string;
  project_id: string;
  asset_id: string | null;
  model_id: string | null;
  serialized_model_id: string | null;
  case_id: string | null;
  kit_id: string | null;
  subrent: boolean;
  supplier_id: string | null;
  quantity: number;
  notes: string | null;
  status: ProjectGearRequestStatus;
  requested_by: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  project_item_id: string | null;
  created_at: string;
  updated_at: string;
};

export type Kit = {
  id: string;
  code: string;
  category_id: string;
  name: string;
  notes: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type KitItem = {
  id: string;
  kit_id: string;
  asset_id: string;
  created_at: string;
};

export type AssetDocument = {
  id: string;
  asset_id: string;
  name: string;
  kind: "invoice" | "manual" | "certificate" | "other";
  storage_path: string;
  created_at: string;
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
  case_id: string | null;
  purchase_id: string | null;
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
            foreignKeyName: "assets_purchase_id_fkey";
            columns: ["purchase_id"];
            referencedRelation: "purchases";
            referencedColumns: ["id"];
          },
        ]
      >;
      kits: Table<
        Kit,
        [
          {
            foreignKeyName: "kits_category_id_fkey";
            columns: ["category_id"];
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ]
      >;
      kit_items: Table<
        KitItem,
        [
          {
            foreignKeyName: "kit_items_kit_id_fkey";
            columns: ["kit_id"];
            referencedRelation: "kits";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "kit_items_asset_id_fkey";
            columns: ["asset_id"];
            referencedRelation: "assets";
            referencedColumns: ["id"];
          },
        ]
      >;
      project_gear_requests: Table<
        ProjectGearRequest,
        [
          {
            foreignKeyName: "project_gear_requests_project_id_fkey";
            columns: ["project_id"];
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_gear_requests_asset_id_fkey";
            columns: ["asset_id"];
            referencedRelation: "assets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_gear_requests_model_id_fkey";
            columns: ["model_id"];
            referencedRelation: "models";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_gear_requests_serialized_model_id_fkey";
            columns: ["serialized_model_id"];
            referencedRelation: "models";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_gear_requests_supplier_id_fkey";
            columns: ["supplier_id"];
            referencedRelation: "suppliers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_gear_requests_case_id_fkey";
            columns: ["case_id"];
            referencedRelation: "unit_cases";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_gear_requests_kit_id_fkey";
            columns: ["kit_id"];
            referencedRelation: "kits";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_gear_requests_requested_by_fkey";
            columns: ["requested_by"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_gear_requests_reviewed_by_fkey";
            columns: ["reviewed_by"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_gear_requests_project_item_id_fkey";
            columns: ["project_item_id"];
            referencedRelation: "project_items";
            referencedColumns: ["id"];
          },
        ]
      >;
      asset_images: Table<AssetImage>;
      asset_documents: Table<AssetDocument>;
      stock_movements: Table<StockMovement>;
      damage_reports: Table<DamageReport>;
      project_types: Table<ProjectType>;
      clients: Table<Client>;
      projects: Table<
        Project,
        [
          {
            foreignKeyName: "projects_client_id_fkey";
            columns: ["client_id"];
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_project_type_id_fkey";
            columns: ["project_type_id"];
            referencedRelation: "project_types";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_venue_id_fkey";
            columns: ["venue_id"];
            referencedRelation: "venues";
            referencedColumns: ["id"];
          },
        ]
      >;
      project_assignments: Table<
        ProjectAssignment,
        [
          {
            foreignKeyName: "project_assignments_project_id_fkey";
            columns: ["project_id"];
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_assignments_user_id_fkey";
            columns: ["user_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ]
      >;
      project_items: Table<
        ProjectItem,
        [
          {
            foreignKeyName: "project_items_project_id_fkey";
            columns: ["project_id"];
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_items_asset_id_fkey";
            columns: ["asset_id"];
            referencedRelation: "assets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_items_model_id_fkey";
            columns: ["model_id"];
            referencedRelation: "models";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_items_supplier_id_fkey";
            columns: ["supplier_id"];
            referencedRelation: "suppliers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_items_case_id_fkey";
            columns: ["case_id"];
            referencedRelation: "unit_cases";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_items_kit_id_fkey";
            columns: ["kit_id"];
            referencedRelation: "kits";
            referencedColumns: ["id"];
          },
        ]
      >;
      checkouts: Table<
        Checkout,
        [
          {
            foreignKeyName: "checkouts_asset_id_fkey";
            columns: ["asset_id"];
            referencedRelation: "assets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "checkouts_project_id_fkey";
            columns: ["project_id"];
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "checkouts_unit_id_fkey";
            columns: ["unit_id"];
            referencedRelation: "numbered_units";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "checkouts_model_id_fkey";
            columns: ["model_id"];
            referencedRelation: "models";
            referencedColumns: ["id"];
          },
        ]
      >;
      purchases: Table<
        Purchase,
        [
          {
            foreignKeyName: "purchases_supplier_id_fkey";
            columns: ["supplier_id"];
            referencedRelation: "suppliers";
            referencedColumns: ["id"];
          },
        ]
      >;
      unit_cases: Table<UnitCase>;
      venues: Table<Venue>;
      suppliers: Table<Supplier>;
      subrent_inventory: Table<SubrentInventory>;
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
      role_features: Table<RoleFeature>;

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
          {
            foreignKeyName: "numbered_units_purchase_id_fkey";
            columns: ["purchase_id"];
            referencedRelation: "purchases";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "numbered_units_case_id_fkey";
            columns: ["case_id"];
            referencedRelation: "unit_cases";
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
        Args: {
          p_asset: string;
          p_condition: Condition;
          p_notes: string | null;
          p_project?: string | null;
        };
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
      checkout_case: {
        Args: { p_case: string; p_project: string };
        Returns: number;
      };
      checkin_case: {
        Args: { p_case: string; p_project: string };
        Returns: number;
      };
      checkout_kit: {
        Args: { p_kit: string; p_project: string };
        Returns: number;
      };
      checkin_kit: {
        Args: { p_kit: string; p_project: string };
        Returns: number;
      };
      confirm_count_out: {
        Args: {
          p_project: string;
          p_model: string | null;
          p_asset: string | null;
          p_qty: number;
        };
        Returns: string;
      };
      confirm_count_in: {
        Args: { p_checkout: string; p_qty_in: number };
        Returns: string;
      };
      next_job_number: {
        Args: { p_day: string };
        Returns: number;
      };
      next_case_number: {
        Args: Record<string, never>;
        Returns: number;
      };
      create_gear_request: {
        Args: {
          p_project: string;
          p_asset: string | null;
          p_model: string | null;
          p_serialized_model: string | null;
          p_case: string | null;
          p_kit: string | null;
          p_subrent: boolean;
          p_supplier: string | null;
          p_quantity: number;
          p_notes: string | null;
        };
        Returns: string;
      };
      update_gear_request: {
        Args: {
          p_request: string;
          p_asset: string | null;
          p_model: string | null;
          p_serialized_model: string | null;
          p_case: string | null;
          p_kit: string | null;
          p_subrent: boolean;
          p_supplier: string | null;
          p_quantity: number;
          p_notes: string | null;
        };
        Returns: string;
      };
      withdraw_gear_request: {
        Args: { p_request: string };
        Returns: string;
      };
      update_my_full_name: {
        Args: { p_full_name: string };
        Returns: string;
      };
      soft_delete_project: {
        Args: { p_project: string; p_confirm: string };
        Returns: undefined;
      };
      soft_delete_asset: {
        Args: { p_asset: string };
        Returns: number;
      };
      mark_checkout_missing: {
        Args: { p_checkout: string; p_notes?: string | null };
        Returns: string;
      };
      list_archived_assets: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          asset_tag: string | null;
          name: string | null;
          kind: AssetKind;
          status: AssetStatus;
          serial_number: string | null;
          purchase_cost: number | null;
          deleted_at: string;
          model_name: string | null;
          category_name: string | null;
          location_name: string | null;
        }[];
      };
      list_archived_suppliers: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          name: string;
          email: string | null;
          website: string | null;
          deleted_at: string;
        }[];
      };
      list_archived_subrent: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          model_name: string | null;
          make: string | null;
          category_name: string | null;
          quantity: number;
          rental_rate: number | null;
          supplier_name: string | null;
          status: string;
          deleted_at: string;
        }[];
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
