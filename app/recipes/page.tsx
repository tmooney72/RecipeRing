'use client'

import {useEffect, useState} from 'react'
import {useRouter} from 'next/navigation'
import {createClientSupabaseClient} from '@/lib/supabase'

import type {Database} from '@/lib/supabase'

type Recipe = Database['public']['Tables']['recipes']['Row']

export default function RecipesPage() {
    const router = useRouter()

    const [recipes, setRecipes] = useState<Recipe[]>([])
    const [loading, setLoading] = useState(true)
    const [user, setUser] = useState<any>(null)

    useEffect(() => {
        const checkAuthAndLoadRecipes = async () => {
            const supabase = createClientSupabaseClient()

            const {data: {session}} = await supabase.auth.getSession()

            if (!session) {
                router.push('/login')
                return
            }

            setUser(session.user)

            const {data: recipesData, error} = await supabase.from('recipes').select('*').order('created_at', {ascending: false})

            if (error) {
                console.error('Error loading recipes:', error)
            } else {
                setRecipes(recipesData || [])
            }
            setLoading(false)
        }

        checkAuthAndLoadRecipes()
    }, [router])

    const startCookRoom = async (recipe: Recipe) => {
        const supabase = createClientSupabaseClient()

        const {data: cookRoom, error} = await supabase.from('cook_rooms').insert({
            recipe_id: recipe.id,
            host_id: user.id,
            status: 'active'
        }).select().single()

        if (error) {
            console.error('Error creating cook room:', error)
            alert('Failed to create cook room. Please try again.')
            return
        }

        router.push(`/r/${cookRoom.id}`)
    }

    const formatTime = (minutes: number) => {
        if (minutes < 60) return `${minutes}m`
        const hours = Math.floor(minutes / 60)
        const mins = minutes % 60
        return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
    }

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4">⏳</div>
          <p className="text-gray-600">Loading recipes...</p>
        </div>
      </div>

        )
    }

    return (
        <div className="min-h-screen bg-gray-50">
          {/* Header */}
          <div className="bg-white shadow-sm border-b">
            <div className="max-w-7xl mx-auto px-4 py-6">
              <div className="flex justify-between items-center">
                <div>
                  <h1 className="text-3xl font-bold text-gray-900">
                    🍳 Recipes
                  </h1>
                  <p className="text-gray-600 mt-1">
                    Choose a recipe to start cooking with friends
                  </p>
                </div>
                <div className="text-sm text-gray-600">
                  Welcome, {user?.email}
                </div>
              </div>
            </div>
          </div>
    
          {/* Recipes Grid */}
          <div className="max-w-7xl mx-auto px-4 py-8">
            {recipes.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-6xl mb-4">📝</div>
                <h2 className="text-xl font-semibold text-gray-900 mb-2">
                  No recipes yet
                </h2>
                <p className="text-gray-600">
                  Recipes will appear here once they're added to the database.
                </p>
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {recipes.map((recipe) => (
                  <div key={recipe.id} className="recipe-card">
                    <div className="flex justify-between items-start mb-3">
                      <h3 className="text-xl font-semibold text-gray-900">
                        {recipe.title}
                      </h3>
                      <span className="text-sm text-orange-600 font-medium">
                        {formatTime(recipe.total_minutes)}
                      </span>
                    </div>
                    
                    <p className="text-gray-600 mb-4 line-clamp-2">
                      {recipe.description}
                    </p>
                    
                    <div className="flex justify-between items-center mb-4">
                      <div className="flex items-center space-x-4 text-sm text-gray-500">
                        <span>👥 {recipe.servings} servings</span>
                        <span>📋 {recipe.steps.length} steps</span>
                      </div>
                    </div>
                    
                    <button
                      onClick={() => startCookRoom(recipe)}
                      className="btn-primary w-full"
                    >
                      Start Cook Room
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )
}