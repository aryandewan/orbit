
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "acquisitions": {
                  Row: {
                    "created_at": string,"journey_id": string | null,"look": string | null,"profile_id": string,"referrer_id": string | null,"via": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"journey_id"?: string | null,"look"?: string | null,"profile_id": string,"referrer_id"?: string | null,"via": string
                  }
                  Update: {
                    "created_at"?: string,"journey_id"?: string | null,"look"?: string | null,"profile_id"?: string,"referrer_id"?: string | null,"via"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "acquisitions_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "acquisitions_referrer_id_fkey"
      columns: ["referrer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"analytics_events": {
                  Row: {
                    "dedupe_key": string,"id": number,"journey_id": string | null,"kind": string,"media_id": string | null,"occurred_at": string,"profile_id": string,"referrer_host": string | null,"target": string | null,"widget_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "dedupe_key": string,"id"?: never,"journey_id"?: string | null,"kind": string,"media_id"?: string | null,"occurred_at"?: string,"profile_id": string,"referrer_host"?: string | null,"target"?: string | null,"widget_id"?: string | null
                  }
                  Update: {
                    "dedupe_key"?: string,"id"?: never,"journey_id"?: string | null,"kind"?: string,"media_id"?: string | null,"occurred_at"?: string,"profile_id"?: string,"referrer_host"?: string | null,"target"?: string | null,"widget_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "analytics_events_journey_id_fkey"
      columns: ["journey_id"]
isOneToOne: false
      referencedRelation: "journeys"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "analytics_events_media_id_fkey"
      columns: ["media_id"]
isOneToOne: false
      referencedRelation: "media_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "analytics_events_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"connected_accounts": {
                  Row: {
                    "auto_add_episodes": boolean,"connected_at": string,"created_at": string,"disconnected_at": string | null,"id": string,"last_checked_at": string | null,"last_error_code": string | null,"last_full_sync_at": string | null,"last_synced_at": string | null,"next_sync_at": string | null,"profile_id": string,"provider": string,"provider_account_id": string,"provider_business_id": string | null,"provider_subject_id": string | null,"status": string,"suggest_journeys": boolean,"sync_enabled": boolean,"updated_at": string,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auto_add_episodes"?: boolean,"connected_at"?: string,"created_at"?: string,"disconnected_at"?: string | null,"id"?: string,"last_checked_at"?: string | null,"last_error_code"?: string | null,"last_full_sync_at"?: string | null,"last_synced_at"?: string | null,"next_sync_at"?: string | null,"profile_id": string,"provider"?: string,"provider_account_id": string,"provider_business_id"?: string | null,"provider_subject_id"?: string | null,"status"?: string,"suggest_journeys"?: boolean,"sync_enabled"?: boolean,"updated_at"?: string,"username": string
                  }
                  Update: {
                    "auto_add_episodes"?: boolean,"connected_at"?: string,"created_at"?: string,"disconnected_at"?: string | null,"id"?: string,"last_checked_at"?: string | null,"last_error_code"?: string | null,"last_full_sync_at"?: string | null,"last_synced_at"?: string | null,"next_sync_at"?: string | null,"profile_id"?: string,"provider"?: string,"provider_account_id"?: string,"provider_business_id"?: string | null,"provider_subject_id"?: string | null,"status"?: string,"suggest_journeys"?: boolean,"sync_enabled"?: boolean,"updated_at"?: string,"username"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "connected_accounts_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"content_reports": {
                  Row: {
                    "created_at": string,"details": string,"id": string,"page_path": string,"profile_id": string | null,"reason": string,"reporter_email": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: string,"id"?: string,"page_path": string,"profile_id"?: string | null,"reason": string,"reporter_email"?: string | null,"status"?: string
                  }
                  Update: {
                    "created_at"?: string,"details"?: string,"id"?: string,"page_path"?: string,"profile_id"?: string | null,"reason"?: string,"reporter_email"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "content_reports_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"data_deletion_requests": {
                  Row: {
                    "confirmation_code": string,"created_at": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmation_code": string,"created_at"?: string,"status": string
                  }
                  Update: {
                    "confirmation_code"?: string,"created_at"?: string,"status"?: string
                  }
                  Relationships: [
                    
                  ]
                },"instagram_credentials": {
                  Row: {
                    "connected_account_id": string,"created_at": string,"login_config_id": string | null,"token_ciphertext": string,"token_expires_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "connected_account_id": string,"created_at"?: string,"login_config_id"?: string | null,"token_ciphertext": string,"token_expires_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "connected_account_id"?: string,"created_at"?: string,"login_config_id"?: string | null,"token_ciphertext"?: string,"token_expires_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "instagram_credentials_connected_account_id_fkey"
      columns: ["connected_account_id"]
isOneToOne: true
      referencedRelation: "connected_accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"instagram_pending_connections": {
                  Row: {
                    "accounts": NonNullable<Json>,"created_at": string,"expires_at": string,"profile_id": string,"provider_business_id": string | null,"provider_subject_id": string | null,"token_ciphertext": string,"token_expires_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accounts": NonNullable<Json>,"created_at"?: string,"expires_at"?: string,"profile_id": string,"provider_business_id"?: string | null,"provider_subject_id"?: string | null,"token_ciphertext": string,"token_expires_at"?: string | null
                  }
                  Update: {
                    "accounts"?: NonNullable<Json>,"created_at"?: string,"expires_at"?: string,"profile_id"?: string,"provider_business_id"?: string | null,"provider_subject_id"?: string | null,"token_ciphertext"?: string,"token_expires_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "instagram_pending_connections_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"invite_events": {
                  Row: {
                    "dedupe_key": string,"id": number,"journey_id": string | null,"kind": string,"look": string | null,"occurred_at": string,"profile_id": string,"via": string
                  }
                  ComputedFields: never
                  Insert: {
                    "dedupe_key": string,"id"?: never,"journey_id"?: string | null,"kind": string,"look"?: string | null,"occurred_at"?: string,"profile_id": string,"via": string
                  }
                  Update: {
                    "dedupe_key"?: string,"id"?: never,"journey_id"?: string | null,"kind"?: string,"look"?: string | null,"occurred_at"?: string,"profile_id"?: string,"via"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invite_events_journey_id_fkey"
      columns: ["journey_id"]
isOneToOne: false
      referencedRelation: "journeys"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invite_events_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"journey_candidate_media": {
                  Row: {
                    "bucket": string,"candidate_id": string,"confidence": number,"episode_label": string | null,"episode_number": number | null,"media_id": string,"profile_id": string,"reasons": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "bucket": string,"candidate_id": string,"confidence": number,"episode_label"?: string | null,"episode_number"?: number | null,"media_id": string,"profile_id": string,"reasons"?: NonNullable<Json>
                  }
                  Update: {
                    "bucket"?: string,"candidate_id"?: string,"confidence"?: number,"episode_label"?: string | null,"episode_number"?: number | null,"media_id"?: string,"profile_id"?: string,"reasons"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "journey_candidate_media_candidate_id_profile_id_fkey"
      columns: ["candidate_id","profile_id"]
isOneToOne: false
      referencedRelation: "journey_candidates"
      referencedColumns: ["id","profile_id"]
    },{
      foreignKeyName: "journey_candidate_media_media_id_profile_id_fkey"
      columns: ["media_id","profile_id"]
isOneToOne: false
      referencedRelation: "media_items"
      referencedColumns: ["id","profile_id"]
    }
                  ]
                },"journey_candidates": {
                  Row: {
                    "confidence": number,"connected_account_id": string,"created_at": string,"id": string,"profile_id": string,"reasons": NonNullable<Json>,"series_key": string,"signature": NonNullable<Json>,"status": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confidence": number,"connected_account_id": string,"created_at"?: string,"id"?: string,"profile_id": string,"reasons"?: NonNullable<Json>,"series_key": string,"signature": NonNullable<Json>,"status"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "confidence"?: number,"connected_account_id"?: string,"created_at"?: string,"id"?: string,"profile_id"?: string,"reasons"?: NonNullable<Json>,"series_key"?: string,"signature"?: NonNullable<Json>,"status"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "journey_candidates_connected_account_id_profile_id_fkey"
      columns: ["connected_account_id","profile_id"]
isOneToOne: false
      referencedRelation: "connected_accounts"
      referencedColumns: ["id","profile_id"]
    }
                  ]
                },"journey_media": {
                  Row: {
                    "confidence": number | null,"created_at": string,"decided_by": string,"episode_label": string | null,"episode_number": number | null,"journey_id": string,"media_id": string,"number_source": string,"profile_id": string,"reasons": NonNullable<Json>,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confidence"?: number | null,"created_at"?: string,"decided_by": string,"episode_label"?: string | null,"episode_number"?: number | null,"journey_id": string,"media_id": string,"number_source"?: string,"profile_id": string,"reasons"?: NonNullable<Json>,"status": string,"updated_at"?: string
                  }
                  Update: {
                    "confidence"?: number | null,"created_at"?: string,"decided_by"?: string,"episode_label"?: string | null,"episode_number"?: number | null,"journey_id"?: string,"media_id"?: string,"number_source"?: string,"profile_id"?: string,"reasons"?: NonNullable<Json>,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "journey_media_journey_id_profile_id_fkey"
      columns: ["journey_id","profile_id"]
isOneToOne: false
      referencedRelation: "journeys"
      referencedColumns: ["id","profile_id"]
    },{
      foreignKeyName: "journey_media_media_id_profile_id_fkey"
      columns: ["media_id","profile_id"]
isOneToOne: false
      referencedRelation: "media_items"
      referencedColumns: ["id","profile_id"]
    }
                  ]
                },"journeys": {
                  Row: {
                    "auto_add": boolean,"confirmed_at": string,"connected_account_id": string,"created_at": string,"id": string,"profile_id": string,"series_key": string,"signature": NonNullable<Json>,"slug": string,"title": string,"updated_at": string,"visibility": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auto_add"?: boolean,"confirmed_at"?: string,"connected_account_id": string,"created_at"?: string,"id"?: string,"profile_id": string,"series_key": string,"signature": NonNullable<Json>,"slug": string,"title": string,"updated_at"?: string,"visibility"?: string
                  }
                  Update: {
                    "auto_add"?: boolean,"confirmed_at"?: string,"connected_account_id"?: string,"created_at"?: string,"id"?: string,"profile_id"?: string,"series_key"?: string,"signature"?: NonNullable<Json>,"slug"?: string,"title"?: string,"updated_at"?: string,"visibility"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "journeys_connected_account_id_profile_id_fkey"
      columns: ["connected_account_id","profile_id"]
isOneToOne: false
      referencedRelation: "connected_accounts"
      referencedColumns: ["id","profile_id"]
    },{
      foreignKeyName: "journeys_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"media_items": {
                  Row: {
                    "caption": string | null,"connected_account_id": string,"created_at": string,"hashtags": (string)[],"id": string,"import_status": string,"is_hidden": boolean,"last_synced_at": string,"media_product_type": string,"media_type": string,"permalink": string,"profile_id": string,"provider": string,"provider_media_id": string,"published_at": string,"thumbnail_url": string | null,"unavailable_since": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "caption"?: string | null,"connected_account_id": string,"created_at"?: string,"hashtags"?: (string)[],"id"?: string,"import_status"?: string,"is_hidden"?: boolean,"last_synced_at"?: string,"media_product_type": string,"media_type": string,"permalink": string,"profile_id": string,"provider"?: string,"provider_media_id": string,"published_at": string,"thumbnail_url"?: string | null,"unavailable_since"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "caption"?: string | null,"connected_account_id"?: string,"created_at"?: string,"hashtags"?: (string)[],"id"?: string,"import_status"?: string,"is_hidden"?: boolean,"last_synced_at"?: string,"media_product_type"?: string,"media_type"?: string,"permalink"?: string,"profile_id"?: string,"provider"?: string,"provider_media_id"?: string,"published_at"?: string,"thumbnail_url"?: string | null,"unavailable_since"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "media_items_connected_account_id_profile_id_fkey"
      columns: ["connected_account_id","profile_id"]
isOneToOne: false
      referencedRelation: "connected_accounts"
      referencedColumns: ["id","profile_id"]
    }
                  ]
                },"profile_drafts": {
                  Row: {
                    "appearance": NonNullable<Json>,"avatar_path": string | null,"bio": string,"created_at": string,"display_name": string,"profile_id": string,"revision": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "appearance"?: NonNullable<Json>,"avatar_path"?: string | null,"bio"?: string,"created_at"?: string,"display_name"?: string,"profile_id": string,"revision"?: number,"updated_at"?: string
                  }
                  Update: {
                    "appearance"?: NonNullable<Json>,"avatar_path"?: string | null,"bio"?: string,"created_at"?: string,"display_name"?: string,"profile_id"?: string,"revision"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profile_drafts_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profile_settings": {
                  Row: {
                    "created_at": string,"profile_id": string,"search_indexing": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"profile_id": string,"search_indexing"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"profile_id"?: string,"search_indexing"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profile_settings_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"id": string,"onboarding_completed_at": string | null,"onboarding_step": string,"updated_at": string,"username": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"onboarding_completed_at"?: string | null,"onboarding_step"?: string,"updated_at"?: string,"username"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"onboarding_completed_at"?: string | null,"onboarding_step"?: string,"updated_at"?: string,"username"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"published_profiles": {
                  Row: {
                    "document": NonNullable<Json>,"draft_revision": number,"first_published_at": string,"is_live": boolean,"profile_id": string,"published_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "document": NonNullable<Json>,"draft_revision": number,"first_published_at"?: string,"is_live"?: boolean,"profile_id": string,"published_at"?: string
                  }
                  Update: {
                    "document"?: NonNullable<Json>,"draft_revision"?: number,"first_published_at"?: string,"is_live"?: boolean,"profile_id"?: string,"published_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "published_profiles_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"rate_limits": {
                  Row: {
                    "hits": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hits"?: number,"key": string,"window_start"?: string
                  }
                  Update: {
                    "hits"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"reserved_usernames": {
                  Row: {
                    "username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "username": string
                  }
                  Update: {
                    "username"?: string
                  }
                  Relationships: [
                    
                  ]
                },"sync_jobs": {
                  Row: {
                    "attempts": number,"connected_account_id": string,"created_at": string,"episodes_added": number,"error_code": string | null,"failures": number,"finished_at": string | null,"id": string,"items_seen": number,"kind": string,"lease_expires_at": string | null,"page_cursor": string | null,"pages_fetched": number,"profile_id": string,"reels_new": number,"reels_removed": number,"reels_seen": number,"reels_updated": number,"run_after": string,"started_at": string | null,"status": string,"trigger": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"connected_account_id": string,"created_at"?: string,"episodes_added"?: number,"error_code"?: string | null,"failures"?: number,"finished_at"?: string | null,"id"?: string,"items_seen"?: number,"kind": string,"lease_expires_at"?: string | null,"page_cursor"?: string | null,"pages_fetched"?: number,"profile_id": string,"reels_new"?: number,"reels_removed"?: number,"reels_seen"?: number,"reels_updated"?: number,"run_after"?: string,"started_at"?: string | null,"status"?: string,"trigger": string,"updated_at"?: string
                  }
                  Update: {
                    "attempts"?: number,"connected_account_id"?: string,"created_at"?: string,"episodes_added"?: number,"error_code"?: string | null,"failures"?: number,"finished_at"?: string | null,"id"?: string,"items_seen"?: number,"kind"?: string,"lease_expires_at"?: string | null,"page_cursor"?: string | null,"pages_fetched"?: number,"profile_id"?: string,"reels_new"?: number,"reels_removed"?: number,"reels_seen"?: number,"reels_updated"?: number,"run_after"?: string,"started_at"?: string | null,"status"?: string,"trigger"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sync_jobs_connected_account_id_profile_id_fkey"
      columns: ["connected_account_id","profile_id"]
isOneToOne: false
      referencedRelation: "connected_accounts"
      referencedColumns: ["id","profile_id"]
    }
                  ]
                },"widgets": {
                  Row: {
                    "config": NonNullable<Json>,"created_at": string,"id": string,"is_visible": boolean,"journey_id": string | null,"layout": NonNullable<Json>,"position": number,"profile_id": string,"type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "config"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"is_visible"?: boolean,"journey_id"?: string | null,"layout"?: NonNullable<Json>,"position": number,"profile_id": string,"type": string,"updated_at"?: string
                  }
                  Update: {
                    "config"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"is_visible"?: boolean,"journey_id"?: string | null,"layout"?: NonNullable<Json>,"position"?: number,"profile_id"?: string,"type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "widgets_journey_id_profile_id_fkey"
      columns: ["journey_id","profile_id"]
isOneToOne: false
      referencedRelation: "journeys"
      referencedColumns: ["id","profile_id"]
    },{
      foreignKeyName: "widgets_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "apply_detection":
{ Args: { "p_account_id": string,"p_additions": Json,"p_candidates": Json,"p_numbers": Json }; Returns: {
              "candidates_open": number,"episodes_added": number,"suggestions_added": number
            }[]
                           },
"claim_sync_job":
{ Args: { "p_job_id"?: string,"p_lease_seconds": number }; Returns: {
              "attempts": number,
"connected_account_id": string,
"created_at": string,
"episodes_added": number,
"error_code": string | null,
"failures": number,
"finished_at": string | null,
"id": string,
"items_seen": number,
"kind": string,
"lease_expires_at": string | null,
"page_cursor": string | null,
"pages_fetched": number,
"profile_id": string,
"reels_new": number,
"reels_removed": number,
"reels_seen": number,
"reels_updated": number,
"run_after": string,
"started_at": string | null,
"status": string,
"trigger": string,
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "sync_jobs"
        isOneToOne: false
        isSetofReturn: true
      } },
"claim_username":
{ Args: { "p_username": string }; Returns: string
                           },
"confirm_journey_candidate":
{ Args: { "p_candidate_id": string,"p_excluded": (string)[],"p_included": (string)[],"p_title": string,"p_visibility": string }; Returns: {
              "journey_id": string,"journey_slug": string
            }[]
                           },
"connect_instagram_account":
{ Args: { "p_account_id": string,"p_business_id": string,"p_login_config_id": string,"p_profile_id": string,"p_provider_account_id": string,"p_subject_id": string,"p_token_ciphertext": string,"p_token_expires_at": string,"p_username": string }; Returns: string
                           },
"consume_rate_limit":
{ Args: { "p_key": string,"p_limit": number,"p_window_seconds": number }; Returns: boolean
                           },
"correct_episode_number":
{ Args: { "p_episode_number": number,"p_journey_id": string,"p_media_id": string }; Returns: undefined
                           },
"decide_journey_media":
{ Args: { "p_episode_label"?: string,"p_episode_number"?: number,"p_journey_id": string,"p_media_id": string,"p_status": string }; Returns: undefined
                           },
"delete_journey":
{ Args: { "p_journey_id": string }; Returns: undefined
                           },
"disconnect_instagram_account":
{ Args: { "p_account_id": string,"p_delete_content": boolean,"p_profile_id": string }; Returns: boolean
                           },
"enqueue_due_syncs":
{ Args: { "p_full_after": string,"p_limit": number }; Returns: number
                           },
"enqueue_sync_job":
{ Args: { "p_account_id": string,"p_kind": string,"p_trigger": string }; Returns: string
                           },
"find_accounts_for_meta_user":
{ Args: { "p_meta_id": string }; Returns: {
              "account_id": string,"profile_id": string,"username": string
            }[]
                           },
"finish_full_pass":
{ Args: { "p_account_id": string,"p_started_at": string }; Returns: number
                           },
"forget_pending_for_meta_user":
{ Args: { "p_meta_id": string }; Returns: number
                           },
"get_analytics":
{ Args: { "p_from": string,"p_to": string }; Returns: Json
                           },
"get_public_journey":
{ Args: { "p_slug": string,"p_username": string }; Returns: Json
                           },
"get_public_profile":
{ Args: { "p_username": string }; Returns: Json
                           },
"growth_report":
{ Args: { "p_by"?: string,"p_from": string,"p_to": string }; Returns: {
              "connected": number,"name": string,"registered": number,"registered_pct": number,"seen": number,"set_up": number,"set_up_pct": number,"signed_up": number,"tapped": number,"tapped_pct": number,"went_live": number
            }[]
                           },
"list_indexable_pages":
{ Args: { "p_limit": number }; Returns: {
              "slug": string,"updated_at": string,"username": string
            }[]
                           },
"my_source":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"prepare_sign_up":
{ Args: { "p_email": string,"p_username": string }; Returns: string
                           },
"publish_profile":
{ Args: { "p_expected_revision": number }; Returns: string
                           },
"record_acquisition":
{ Args: { "p_from": string,"p_journey": string,"p_profile_id": string,"p_via": string }; Returns: boolean
                           },
"record_invite_event":
{ Args: { "p_dedupe_key": string,"p_journey_id": string,"p_kind": string,"p_username": string,"p_via": string }; Returns: boolean
                           },
"record_public_event":
{ Args: { "p_dedupe_key": string,"p_journey_id": string,"p_kind": string,"p_media_id": string,"p_referrer_host": string,"p_target": string,"p_username": string,"p_viewer": string,"p_widget_id": string }; Returns: boolean
                           },
"run_maintenance":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"save_profile_draft":
{ Args: { "p_appearance": Json,"p_avatar_path": string,"p_bio": string,"p_display_name": string,"p_expected_revision": number,"p_widgets": Json }; Returns: number
                           },
"set_candidate_dismissed":
{ Args: { "p_candidate_id": string,"p_dismissed": boolean }; Returns: undefined
                           },
"set_media_hidden":
{ Args: { "p_hidden": boolean,"p_media_id": string }; Returns: undefined
                           },
"set_onboarding_step":
{ Args: { "p_step": string }; Returns: undefined
                           },
"set_profile_live":
{ Args: { "p_live": boolean }; Returns: undefined
                           },
"update_journey":
{ Args: { "p_auto_add"?: boolean,"p_journey_id": string,"p_title"?: string,"p_visibility"?: string }; Returns: string
                           },
"update_profile_settings":
{ Args: { "p_search_indexing": boolean }; Returns: undefined
                           },
"update_sync_preferences":
{ Args: { "p_auto_add_episodes": boolean,"p_suggest_journeys": boolean,"p_sync_enabled": boolean }; Returns: undefined
                           },
"upsert_media_batch":
{ Args: { "p_account_id": string,"p_items": Json,"p_profile_id": string }; Returns: {
              "inserted": number,"updated": number
            }[]
                           },
"username_status":
{ Args: { "p_username": string }; Returns: string
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
