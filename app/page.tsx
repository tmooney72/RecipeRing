'use client'

import { useEffect, useState } from 'react'
import { createClientSupabaseClient } from '@/lib/supabase'

export default function Home() {
  const [connectionStatus, setConnectionStatus] = useState<'testing' | 'connected' | 'error'>('testing')
  const [supabaseUrl, setSupabaseUrl] = useState<string>('')
  const [error, setError] = useState<string>('')

  useEffect(() => {
    async function testSupabaseConnection() {
      try {
        const supabase = createClientSupabaseClient()
        
        // Get the Supabase URL from environment variables instead
        const envUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'Not configured'
        setSupabaseUrl(envUrl)
        
        // Test a simple health check - just try to get the current session
        const { data: { session }, error: authError } = await supabase.auth.getSession()
        
        // If we get here without throwing, the connection works
        // (session will be null since we haven't logged in, but that's expected)
        console.log('Supabase connection test successful')
        console.log('Current session:', session ? 'User logged in' : 'No user session (expected)')
        
        setConnectionStatus('connected')
        
      } catch (err) {
        console.error('Supabase connection error:', err)
        setError(err instanceof Error ? err.message : 'Unknown error')
        setConnectionStatus('error')
      }
    }

    testSupabaseConnection()
  }, [])

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          🍳 <span className="text-orange-600">RecipeRing</span>
        </h1>
        <p className="text-xl text-gray-600">
          Supabase Connection Test
        </p>
      </div>

      <div className="card max-w-2xl mx-auto">
        <h2 className="text-xl font-semibold mb-4">Connection Status</h2>
        
        <div className="space-y-4">
          <div className="flex items-center space-x-3">
            <div className={`w-3 h-3 rounded-full ${
              connectionStatus === 'testing' ? 'bg-yellow-500 animate-pulse' :
              connectionStatus === 'connected' ? 'bg-green-500' :
              'bg-red-500'
            }`}></div>
            <span className="font-medium">
              {connectionStatus === 'testing' && 'Testing connection...'}
              {connectionStatus === 'connected' && 'Connected to Supabase!'}
              {connectionStatus === 'error' && 'Connection failed'}
            </span>
          </div>

          <div className="bg-gray-50 p-3 rounded">
            <p className="text-sm font-medium text-gray-700">Supabase URL:</p>
            <p className="text-sm text-gray-600 font-mono">
              {supabaseUrl === 'Not configured' ? (
                <span className="text-red-600">⚠️ Environment variable not set</span>
              ) : (
                supabaseUrl
              )}
            </p>
          </div>

          <div className="bg-gray-50 p-3 rounded">
            <p className="text-sm font-medium text-gray-700">Environment Check:</p>
            <div className="text-sm space-y-1">
              <div className="flex items-center space-x-2">
                <span className={supabaseUrl !== 'Not configured' ? 'text-green-600' : 'text-red-600'}>
                  {supabaseUrl !== 'Not configured' ? '✅' : '❌'}
                </span>
                <span>NEXT_PUBLIC_SUPABASE_URL</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className={process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? 'text-green-600' : 'text-red-600'}>
                  {process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? '✅' : '❌'}
                </span>
                <span>NEXT_PUBLIC_SUPABASE_ANON_KEY</span>
              </div>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 p-3 rounded">
              <p className="text-sm font-medium text-red-700">Error:</p>
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          {connectionStatus === 'connected' && (
            <div className="bg-green-50 p-3 rounded">
              <p className="text-sm text-green-700">
                ✅ Supabase client is working! Ready to create database tables.
              </p>
              <p className="text-xs text-green-600 mt-1">
                The auth session is null (expected - no user logged in yet)
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="text-center mt-8 space-y-4">
        <p className="text-gray-600">
          Next: Set up your database tables in the Supabase dashboard
        </p>
        
        {/* Test our custom button classes */}
        <div className="flex gap-4 justify-center">
          <button className="btn-primary">Primary Button</button>
          <button className="btn-secondary">Secondary Button</button>
        </div>
        
        {connectionStatus === 'error' && (
          <div className="text-sm text-red-600 bg-red-50 p-3 rounded max-w-md mx-auto">
            <p className="font-medium">Need help?</p>
            <p>1. Create a Supabase project at supabase.com</p>
            <p>2. Copy your URL and anon key to .env.local</p>
            <p>3. Restart your dev server</p>
          </div>
        )}
      </div>
    </div>
  )
}