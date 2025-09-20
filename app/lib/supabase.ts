import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";

// Client-side Supabase client (for use in 'use client' components)
export const createClientSupabaseClient = () => {
    return createClientComponentClient<Database>()
}

// Database type definitions
export type Database = {
    public: {
        Tables: {
            profiles: {
                Row: {
                    id: string
                    display_name: string | null
                    email: string
                    created_at: string
                    updated_at: string
                }
                Insert: {
                    id: string
                    display_name?: string | null
                    email: string
                    created_at?: string
                    updated_at?: string
                }
                Update: {
                    id?: string
                    display_name?: string | null
                    email?: string
                    created_at?: string
                    updated_at?: string
                }
            }
            recipes: {
                Row: {
                    id: string
                    title: string
                    description: string | null
                    total_minutes: number
                    servings: number
                    steps: Json[]
                    created_at: string
                    updated_at: string
                }
                Insert: {
                    id?: string
                    title: string
                    description?: string | null
                    total_minutes: number
                    servings: number
                    steps: Json[]
                    created_at?: string
                    updated_at?: string
                }
                Update: {
                    id?: string
                    title?: string
                    description?: string | null
                    total_minutes?: number
                    servings?: number
                    steps?: Json[]
                    created_at?: string
                    updated_at?: string
                }
            }
            cook_rooms: {
                Row: {
                    id: string
                    recipe_id: string
                    host_id: string
                    status: string
                    created_at: string
                    updated_at: string
                }
                Insert: {
                    id?: string
                    recipe_id: string
                    host_id: string
                    status?: string
                    created_at?: string
                    updated_at?: string
                }
                Update: {
                    id?: string
                    recipe_id?: string
                    host_id?: string
                    status?: string
                    created_at?: string
                    updated_at?: string
                }
            }
            room_progress: {
                Row: {
                    id: string
                    room_id: string
                    user_id: string
                    current_step: number
                    created_at: string
                    updated_at: string
                }
                Insert: {
                    id?: string
                    room_id: string
                    user_id: string
                    current_step?: number
                    created_at?: string
                    updated_at?: string
                }
                Update: {
                    id?: string
                    room_id?: string
                    user_id?: string
                    current_step?: number
                    created_at?: string
                    updated_at?: string
                }
            }
        }
    }
}

type Json = string | number | boolean | null |{ [key: string]: Json | undefined} | Json[]