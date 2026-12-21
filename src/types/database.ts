
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "accounts": {
                  Row: {
                    "archived": boolean,"card_last4": string | null,"color": string | null,"created_at": string,"currency": Database["public"]['Enums']["currency_code"],"id": string,"kind": Database["public"]['Enums']["account_kind"],"name": string,"opening_balance_minor": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived"?: boolean,"card_last4"?: string | null,"color"?: string | null,"created_at"?: string,"currency"?: Database["public"]['Enums']["currency_code"],"id"?: string,"kind": Database["public"]['Enums']["account_kind"],"name": string,"opening_balance_minor"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "archived"?: boolean,"card_last4"?: string | null,"color"?: string | null,"created_at"?: string,"currency"?: Database["public"]['Enums']["currency_code"],"id"?: string,"kind"?: Database["public"]['Enums']["account_kind"],"name"?: string,"opening_balance_minor"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"budgets": {
                  Row: {
                    "amount_minor": number,"category_id": string,"created_at": string,"currency": Database["public"]['Enums']["currency_code"],"id": string,"month": string,"rollover": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_minor": number,"category_id": string,"created_at"?: string,"currency"?: Database["public"]['Enums']["currency_code"],"id"?: string,"month": string,"rollover"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "amount_minor"?: number,"category_id"?: string,"created_at"?: string,"currency"?: Database["public"]['Enums']["currency_code"],"id"?: string,"month"?: string,"rollover"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "budgets_user_id_category_id_fkey"
      columns: ["user_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "archived": boolean,"color": string | null,"created_at": string,"icon": string | null,"id": string,"kind": Database["public"]['Enums']["category_kind"],"name": string,"parent_id": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived"?: boolean,"color"?: string | null,"created_at"?: string,"icon"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["category_kind"],"name": string,"parent_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "archived"?: boolean,"color"?: string | null,"created_at"?: string,"icon"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["category_kind"],"name"?: string,"parent_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_user_id_parent_id_fkey"
      columns: ["user_id","parent_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"email_ingest_log": {
                  Row: {
                    "card_last4": string | null,"dismissed_at": string | null,"error": string | null,"id": number,"merchant": string | null,"message_id_hash": string,"occurred_at": string | null,"original_amount_minor": number | null,"original_currency": string | null,"parser_id": string | null,"received_at": string,"result": Database["public"]['Enums']["ingest_result"],"sender_domain": string | null,"subject_hint": string | null,"transaction_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "card_last4"?: string | null,"dismissed_at"?: string | null,"error"?: string | null,"id"?: never,"merchant"?: string | null,"message_id_hash": string,"occurred_at"?: string | null,"original_amount_minor"?: number | null,"original_currency"?: string | null,"parser_id"?: string | null,"received_at"?: string,"result": Database["public"]['Enums']["ingest_result"],"sender_domain"?: string | null,"subject_hint"?: string | null,"transaction_id"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "card_last4"?: string | null,"dismissed_at"?: string | null,"error"?: string | null,"id"?: never,"merchant"?: string | null,"message_id_hash"?: string,"occurred_at"?: string | null,"original_amount_minor"?: number | null,"original_currency"?: string | null,"parser_id"?: string | null,"received_at"?: string,"result"?: Database["public"]['Enums']["ingest_result"],"sender_domain"?: string | null,"subject_hint"?: string | null,"transaction_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "email_ingest_log_user_id_transaction_id_fkey"
      columns: ["user_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"exchange_rates": {
                  Row: {
                    "day": string,"usd_to_crc": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "day": string,"usd_to_crc": number,"user_id"?: string
                  }
                  Update: {
                    "day"?: string,"usd_to_crc"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"ingest_rate_limit": {
                  Row: {
                    "hits": number,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hits"?: number,"window_start": string
                  }
                  Update: {
                    "hits"?: number,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"loan_payments": {
                  Row: {
                    "created_at": string,"fees_minor": number,"id": string,"interest_minor": number,"loan_id": string,"note": string | null,"paid_at": string,"principal_minor": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"fees_minor"?: number,"id"?: string,"interest_minor"?: number,"loan_id": string,"note"?: string | null,"paid_at"?: string,"principal_minor"?: number,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"fees_minor"?: number,"id"?: string,"interest_minor"?: number,"loan_id"?: string,"note"?: string | null,"paid_at"?: string,"principal_minor"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "loan_payments_user_id_loan_id_fkey"
      columns: ["user_id","loan_id"]
isOneToOne: false
      referencedRelation: "loans"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "loan_payments_user_id_loan_id_fkey"
      columns: ["user_id","loan_id"]
isOneToOne: false
      referencedRelation: "v_loan_balance"
      referencedColumns: ["user_id","loan_id"]
    }
                  ]
                },"loans": {
                  Row: {
                    "annual_rate_bps": number,"counterparty": string,"created_at": string,"currency": Database["public"]['Enums']["currency_code"],"direction": Database["public"]['Enums']["loan_direction"],"due_date": string | null,"id": string,"installment_minor": number | null,"note": string | null,"payment_day": number | null,"principal_minor": number,"start_date": string,"status": Database["public"]['Enums']["loan_status"],"term_months": number | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "annual_rate_bps"?: number,"counterparty": string,"created_at"?: string,"currency"?: Database["public"]['Enums']["currency_code"],"direction": Database["public"]['Enums']["loan_direction"],"due_date"?: string | null,"id"?: string,"installment_minor"?: number | null,"note"?: string | null,"payment_day"?: number | null,"principal_minor": number,"start_date": string,"status"?: Database["public"]['Enums']["loan_status"],"term_months"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "annual_rate_bps"?: number,"counterparty"?: string,"created_at"?: string,"currency"?: Database["public"]['Enums']["currency_code"],"direction"?: Database["public"]['Enums']["loan_direction"],"due_date"?: string | null,"id"?: string,"installment_minor"?: number | null,"note"?: string | null,"payment_day"?: number | null,"principal_minor"?: number,"start_date"?: string,"status"?: Database["public"]['Enums']["loan_status"],"term_months"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"merchant_rules": {
                  Row: {
                    "account_id": string | null,"auto_confirm": boolean,"category_id": string | null,"created_at": string,"id": string,"pattern": string,"priority": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id"?: string | null,"auto_confirm"?: boolean,"category_id"?: string | null,"created_at"?: string,"id"?: string,"pattern": string,"priority"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "account_id"?: string | null,"auto_confirm"?: boolean,"category_id"?: string | null,"created_at"?: string,"id"?: string,"pattern"?: string,"priority"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "merchant_rules_user_id_account_id_fkey"
      columns: ["user_id","account_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "merchant_rules_user_id_account_id_fkey"
      columns: ["user_id","account_id"]
isOneToOne: false
      referencedRelation: "v_account_balances"
      referencedColumns: ["user_id","account_id"]
    },{
      foreignKeyName: "merchant_rules_user_id_category_id_fkey"
      columns: ["user_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "auto_lock_minutes": number,"base_currency": Database["public"]['Enums']["currency_code"],"created_at": string,"display_name": string | null,"month_start_day": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auto_lock_minutes"?: number,"base_currency"?: Database["public"]['Enums']["currency_code"],"created_at"?: string,"display_name"?: string | null,"month_start_day"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "auto_lock_minutes"?: number,"base_currency"?: Database["public"]['Enums']["currency_code"],"created_at"?: string,"display_name"?: string | null,"month_start_day"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"recurring_transactions": {
                  Row: {
                    "account_id": string,"active": boolean,"amount_minor": number,"auto_confirm": boolean,"category_id": string | null,"created_at": string,"currency": Database["public"]['Enums']["currency_code"],"end_date": string | null,"frequency": Database["public"]['Enums']["recurrence_freq"],"id": string,"kind": Database["public"]['Enums']["tx_kind"],"merchant": string | null,"next_date": string | null,"note": string | null,"occurrences": number,"start_date": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"active"?: boolean,"amount_minor": number,"auto_confirm"?: boolean,"category_id"?: string | null,"created_at"?: string,"currency": Database["public"]['Enums']["currency_code"],"end_date"?: string | null,"frequency"?: Database["public"]['Enums']["recurrence_freq"],"id"?: string,"kind": Database["public"]['Enums']["tx_kind"],"merchant"?: string | null,"next_date"?: never,"note"?: string | null,"occurrences"?: number,"start_date": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "account_id"?: string,"active"?: boolean,"amount_minor"?: number,"auto_confirm"?: boolean,"category_id"?: string | null,"created_at"?: string,"currency"?: Database["public"]['Enums']["currency_code"],"end_date"?: string | null,"frequency"?: Database["public"]['Enums']["recurrence_freq"],"id"?: string,"kind"?: Database["public"]['Enums']["tx_kind"],"merchant"?: string | null,"next_date"?: never,"note"?: string | null,"occurrences"?: number,"start_date"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recurring_transactions_user_id_account_id_fkey"
      columns: ["user_id","account_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "recurring_transactions_user_id_account_id_fkey"
      columns: ["user_id","account_id"]
isOneToOne: false
      referencedRelation: "v_account_balances"
      referencedColumns: ["user_id","account_id"]
    },{
      foreignKeyName: "recurring_transactions_user_id_category_id_fkey"
      columns: ["user_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"savings_goals": {
                  Row: {
                    "account_id": string | null,"archived": boolean,"color": string | null,"created_at": string,"currency": Database["public"]['Enums']["currency_code"],"icon": string | null,"id": string,"name": string,"target_date": string | null,"target_minor": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id"?: string | null,"archived"?: boolean,"color"?: string | null,"created_at"?: string,"currency"?: Database["public"]['Enums']["currency_code"],"icon"?: string | null,"id"?: string,"name": string,"target_date"?: string | null,"target_minor": number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "account_id"?: string | null,"archived"?: boolean,"color"?: string | null,"created_at"?: string,"currency"?: Database["public"]['Enums']["currency_code"],"icon"?: string | null,"id"?: string,"name"?: string,"target_date"?: string | null,"target_minor"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "savings_goals_user_id_account_id_fkey"
      columns: ["user_id","account_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "savings_goals_user_id_account_id_fkey"
      columns: ["user_id","account_id"]
isOneToOne: false
      referencedRelation: "v_account_balances"
      referencedColumns: ["user_id","account_id"]
    }
                  ]
                },"savings_movements": {
                  Row: {
                    "amount_minor": number,"created_at": string,"goal_id": string,"id": string,"note": string | null,"occurred_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_minor": number,"created_at"?: string,"goal_id": string,"id"?: string,"note"?: string | null,"occurred_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "amount_minor"?: number,"created_at"?: string,"goal_id"?: string,"id"?: string,"note"?: string | null,"occurred_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "savings_movements_user_id_goal_id_fkey"
      columns: ["user_id","goal_id"]
isOneToOne: false
      referencedRelation: "savings_goals"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "savings_movements_user_id_goal_id_fkey"
      columns: ["user_id","goal_id"]
isOneToOne: false
      referencedRelation: "v_savings_progress"
      referencedColumns: ["user_id","goal_id"]
    }
                  ]
                },"transactions": {
                  Row: {
                    "account_id": string | null,"amount_minor": number,"category_id": string | null,"created_at": string,"currency": Database["public"]['Enums']["currency_code"],"id": string,"kind": Database["public"]['Enums']["tx_kind"],"loan_payment_id": string | null,"merchant": string | null,"message_id_hash": string | null,"note": string | null,"occurred_at": string,"recurring_id": string | null,"savings_movement_id": string | null,"source": Database["public"]['Enums']["tx_source"],"status": Database["public"]['Enums']["tx_status"],"to_account_id": string | null,"to_amount_minor": number | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id"?: string | null,"amount_minor": number,"category_id"?: string | null,"created_at"?: string,"currency": Database["public"]['Enums']["currency_code"],"id"?: string,"kind": Database["public"]['Enums']["tx_kind"],"loan_payment_id"?: string | null,"merchant"?: string | null,"message_id_hash"?: string | null,"note"?: string | null,"occurred_at"?: string,"recurring_id"?: string | null,"savings_movement_id"?: string | null,"source"?: Database["public"]['Enums']["tx_source"],"status"?: Database["public"]['Enums']["tx_status"],"to_account_id"?: string | null,"to_amount_minor"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "account_id"?: string | null,"amount_minor"?: number,"category_id"?: string | null,"created_at"?: string,"currency"?: Database["public"]['Enums']["currency_code"],"id"?: string,"kind"?: Database["public"]['Enums']["tx_kind"],"loan_payment_id"?: string | null,"merchant"?: string | null,"message_id_hash"?: string | null,"note"?: string | null,"occurred_at"?: string,"recurring_id"?: string | null,"savings_movement_id"?: string | null,"source"?: Database["public"]['Enums']["tx_source"],"status"?: Database["public"]['Enums']["tx_status"],"to_account_id"?: string | null,"to_amount_minor"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transactions_loan_payment_fk"
      columns: ["user_id","loan_payment_id"]
isOneToOne: false
      referencedRelation: "loan_payments"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transactions_recurring_fk"
      columns: ["user_id","recurring_id"]
isOneToOne: false
      referencedRelation: "recurring_transactions"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transactions_savings_mov_fk"
      columns: ["user_id","savings_movement_id"]
isOneToOne: false
      referencedRelation: "savings_movements"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transactions_user_id_account_id_fkey"
      columns: ["user_id","account_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transactions_user_id_account_id_fkey"
      columns: ["user_id","account_id"]
isOneToOne: false
      referencedRelation: "v_account_balances"
      referencedColumns: ["user_id","account_id"]
    },{
      foreignKeyName: "transactions_user_id_category_id_fkey"
      columns: ["user_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transactions_user_id_to_account_id_fkey"
      columns: ["user_id","to_account_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transactions_user_id_to_account_id_fkey"
      columns: ["user_id","to_account_id"]
isOneToOne: false
      referencedRelation: "v_account_balances"
      referencedColumns: ["user_id","account_id"]
    }
                  ]
                }
          }
          Views: {
            "v_account_balances": {
                  Row: {
                    "account_id": string,"balance_minor": number | null,"currency": Database["public"]['Enums']["currency_code"],"opening_balance_minor": number,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"v_budget_progress": {
                  Row: {
                    "budget_id": string,"budget_minor": number,"carry_minor": number | null,"category_id": string,"currency": Database["public"]['Enums']["currency_code"],"month": string,"rollover": boolean,"spent_minor": number,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "budgets_user_id_category_id_fkey"
      columns: ["user_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"v_category_spend": {
                  Row: {
                    "category_id": string | null,"currency": Database["public"]['Enums']["currency_code"],"month": string | null,"spent_minor": number | null,"tx_count": number,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "transactions_user_id_category_id_fkey"
      columns: ["user_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"v_daily_summary": {
                  Row: {
                    "currency": Database["public"]['Enums']["currency_code"],"day": string | null,"expense_minor": number,"income_minor": number,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"v_loan_balance": {
                  Row: {
                    "annual_rate_bps": number,"counterparty": string,"created_at": string,"currency": Database["public"]['Enums']["currency_code"],"direction": Database["public"]['Enums']["loan_direction"],"due_date": string | null,"installment_minor": number | null,"last_payment_at": string | null,"loan_id": string,"note": string | null,"outstanding_minor": number | null,"paid_fees_minor": number,"paid_interest_minor": number,"paid_principal_minor": number,"payment_day": number | null,"payments_count": number,"principal_minor": number,"start_date": string,"status": Database["public"]['Enums']["loan_status"],"term_months": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"v_monthly_summary": {
                  Row: {
                    "currency": Database["public"]['Enums']["currency_code"],"expense_minor": number,"income_minor": number,"month": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"v_savings_progress": {
                  Row: {
                    "account_id": string | null,"archived": boolean,"color": string | null,"created_at": string,"currency": Database["public"]['Enums']["currency_code"],"goal_id": string,"icon": string | null,"last_movement_at": string | null,"name": string,"saved_minor": number,"target_date": string | null,"target_minor": number,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "savings_goals_user_id_account_id_fkey"
      columns: ["user_id","account_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "savings_goals_user_id_account_id_fkey"
      columns: ["user_id","account_id"]
isOneToOne: false
      referencedRelation: "v_account_balances"
      referencedColumns: ["user_id","account_id"]
    }
                  ]
                }
          }
          Functions: {
            "delete_all_my_data":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"delete_loan_payment":
{ Args: { "p_payment_id": string }; Returns: undefined
                           },
"generate_recurring_transactions":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"has_recent_totp":
{ Args: { "max_age_seconds"?: number }; Returns: boolean
                           },
"ingest_rate_cleanup":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"ingest_rate_hit":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"is_owner_aal2":
{ Args: { "row_user": string }; Returns: boolean
                           },
"record_loan_payment":
{ Args: { "p_account_id"?: string,"p_category_id"?: string,"p_fees_minor"?: number,"p_interest_minor": number,"p_loan_id": string,"p_note"?: string,"p_paid_at": string,"p_principal_minor": number }; Returns: string
                           },
"run_retention":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"seed_default_categories":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"update_loan_payment":
{ Args: { "p_fees_minor"?: number,"p_interest_minor": number,"p_note"?: string,"p_paid_at": string,"p_payment_id": string,"p_principal_minor": number }; Returns: undefined
                           }
          }
          Enums: {
            "account_kind": "cash"|"checking"|"savings"|"credit_card"|"digital_wallet","category_kind": "expense"|"income","currency_code": "CRC"|"USD","ingest_result": "created"|"duplicate"|"unparsed"|"rejected"|"error","loan_direction": "borrowed"|"lent","loan_status": "active"|"paid"|"cancelled","recurrence_freq": "weekly"|"monthly"|"yearly","tx_kind": "expense"|"income"|"transfer","tx_source": "manual"|"email"|"import"|"recurring","tx_status": "confirmed"|"pending_review"|"discarded"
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
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "account_kind": ["cash", "checking", "savings", "credit_card", "digital_wallet"],"category_kind": ["expense", "income"],"currency_code": ["CRC", "USD"],"ingest_result": ["created", "duplicate", "unparsed", "rejected", "error"],"loan_direction": ["borrowed", "lent"],"loan_status": ["active", "paid", "cancelled"],"recurrence_freq": ["weekly", "monthly", "yearly"],"tx_kind": ["expense", "income", "transfer"],"tx_source": ["manual", "email", "import", "recurring"],"tx_status": ["confirmed", "pending_review", "discarded"]
          }
        }
} as const
