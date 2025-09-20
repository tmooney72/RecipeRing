'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { createClientSupabaseClient } from '@/lib/supabase'
import type { Database } from '@/lib/supabase'

type Recipe = Database['public']['Tables']['recipes']['Row']
type CookRoom = Database['public']['Tables']['cook_rooms']['Row']
type RoomProgress = Database['public']['Tables']['room_progress']['Row']
type Profile = Database['public']['Tables']['profiles']['Row']

interface Participant extends RoomProgress {
  profiles: Profile | null
}

interface Step {
  step_number: number
  instruction: string
  duration_minutes?: number
  ingredients?: string[]
}

export default function CookRoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<any>(null)
  const [room, setRoom] = useState<CookRoom | null>(null)
  const [recipe, setRecipe] = useState<Recipe | null>(null)
  const [participants, setParticipants] = useState<Participant[]>([])
  const [currentStep, setCurrentStep] = useState(0)
  const [timer, setTimer] = useState<{ active: boolean; seconds: number; startedBy?: string } | null>(null)
  const [roomId, setRoomId] = useState<string>('')
  const [realtimeStatus, setRealtimeStatus] = useState<string>('Connecting...')

  // Memoize the loadParticipants function to prevent infinite re-renders
  const loadParticipants = useCallback(async (roomId: string, currentUserId?: string) => {
    const supabase = createClientSupabaseClient()
    
    console.log('🔄 Loading participants for room:', roomId)
    
    const { data: participantsData, error } = await supabase
      .from('room_progress')
      .select(`
        *,
        profiles (*)
      `)
      .eq('room_id', roomId)
      .order('created_at', { ascending: true })

    if (!error && participantsData) {
      console.log('✅ Participants loaded:', participantsData.length, 'participants')
      setParticipants(participantsData as Participant[])
      
      // Update current user's step from the database
      const userProgress = participantsData.find(p => p.user_id === (currentUserId || user?.id))
      if (userProgress) {
        console.log('📍 Updating current step to:', userProgress.current_step)
        setCurrentStep(userProgress.current_step)
      }
    } else {
      console.error('❌ Error loading participants:', error)
    }
  }, [user?.id])

  useEffect(() => {
    const initializeRoom = async () => {
      const resolvedParams = await params
      setRoomId(resolvedParams.roomId)
      
      const supabase = createClientSupabaseClient()
      
      // Check authentication
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.push('/login')
        return
      }
      setUser(session.user)

      // Load cook room data
      const { data: roomData, error: roomError } = await supabase
        .from('cook_rooms')
        .select(`
          *,
          recipes (*)
        `)
        .eq('id', resolvedParams.roomId)
        .single()

      if (roomError || !roomData) {
        console.error('Room not found:', roomError)
        router.push('/recipes')
        return
      }

      setRoom(roomData)
      setRecipe(roomData.recipes as Recipe)

      // Join the room using upsert
      const { error: progressError } = await supabase
        .from('room_progress')
        .upsert(
          {
            room_id: resolvedParams.roomId,
            user_id: session.user.id,
            current_step: 0,
            updated_at: new Date().toISOString()
          },
          {
            onConflict: 'room_id,user_id',
            ignoreDuplicates: false
          }
        )

      if (progressError) {
        console.error('Error joining room:', progressError)
      }

      // Load participants
      await loadParticipants(resolvedParams.roomId, session.user.id)
      
      setLoading(false)
    }

    initializeRoom()
  }, [params, router, loadParticipants])

  // Set up real-time subscriptions in a separate effect
  useEffect(() => {
    if (!roomId || !user?.id) return

    const supabase = createClientSupabaseClient()
    
    console.log('🔌 Setting up real-time subscription for room:', roomId)
    
    // Subscribe to room progress changes
    const progressChannel = supabase
      .channel(`room-progress-${roomId}`, {
        config: {
          broadcast: { self: false }, // Don't receive your own broadcasts
        }
      })
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'room_progress',
          filter: `room_id=eq.${roomId}`
        },
        (payload) => {
          console.log('🚀 Real-time update received:', payload)
          console.log('Event type:', payload.eventType)
          console.log('New data:', payload.new)
          console.log('Old data:', payload.old)
          
          // Force reload participants
          loadParticipants(roomId, user.id)
        }
      )
      .on('broadcast', { event: 'timer' }, (payload) => {
        console.log('⏰ Timer broadcast received:', payload)
        setTimer(payload.payload)
      })
      .subscribe((status) => {
        console.log('📡 Subscription status changed:', status)
        setRealtimeStatus(status)
        
        if (status === 'SUBSCRIBED') {
          console.log('✅ Successfully subscribed to real-time updates!')
        } else if (status === 'CHANNEL_ERROR') {
          console.error('❌ Real-time subscription error')
        } else if (status === 'TIMED_OUT') {
          console.error('⏰ Real-time subscription timed out')
        }
      })

    return () => {
      console.log('🔌 Unsubscribing from real-time channel')
      progressChannel.unsubscribe()
    }
  }, [roomId, user?.id, loadParticipants])

  const nextStep = async () => {
    if (!user || !roomId) return
    
    const supabase = createClientSupabaseClient()
    const newStep = currentStep + 1
    
    console.log('➡️ Moving to step:', newStep)
    
    const { error, data } = await supabase
      .from('room_progress')
      .update({ 
        current_step: newStep,
        updated_at: new Date().toISOString()
      })
      .eq('room_id', roomId)
      .eq('user_id', user.id)
      .select()

    if (!error) {
      setCurrentStep(newStep)
      console.log('✅ Step updated successfully, data:', data)
    } else {
      console.error('❌ Error updating step:', error)
    }
  }

  const prevStep = async () => {
    if (!user || !roomId || currentStep <= 0) return
    
    const supabase = createClientSupabaseClient()
    const newStep = currentStep - 1
    
    console.log('⬅️ Moving to step:', newStep)
    
    const { error, data } = await supabase
      .from('room_progress')
      .update({ 
        current_step: newStep,
        updated_at: new Date().toISOString()
      })
      .eq('room_id', roomId)
      .eq('user_id', user.id)
      .select()

    if (!error) {
      setCurrentStep(newStep)
      console.log('✅ Step updated successfully, data:', data)
    } else {
      console.error('❌ Error updating step:', error)
    }
  }

  const startTimer = (minutes: number) => {
    if (!user || !roomId) return
    
    const supabase = createClientSupabaseClient()
    const channel = supabase.channel(`room-progress-${roomId}`)
    
    const timerData = {
      active: true,
      seconds: minutes * 60,
      startedBy: user.email
    }
    
    console.log('⏰ Starting timer:', timerData)
    
    setTimer(timerData)
    channel.send({
      type: 'broadcast',
      event: 'timer',
      payload: timerData
    })
  }

  // Test real-time connection
  const testRealtime = () => {
    if (!roomId) return
    
    const supabase = createClientSupabaseClient()
    const channel = supabase.channel(`room-progress-${roomId}`)
    
    console.log('🧪 Sending test broadcast...')
    channel.send({
      type: 'broadcast',
      event: 'test',
      payload: { message: 'Hello from ' + user?.email, timestamp: Date.now() }
    })
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const getParticipantName = (participant: Participant) => {
    if (participant.profiles) {
      return participant.profiles.display_name || participant.profiles.email
    }
    return 'Unknown User'
  }

  useEffect(() => {
    if (timer?.active && timer.seconds > 0) {
      const interval = setInterval(() => {
        setTimer(prev => prev ? { ...prev, seconds: prev.seconds - 1 } : null)
      }, 1000)
      
      return () => clearInterval(interval)
    }
  }, [timer])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4">⏳</div>
          <p className="text-gray-600">Loading cook room...</p>
        </div>
      </div>
    )
  }

  if (!recipe || !room) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4">❌</div>
          <p className="text-gray-600">Cook room not found</p>
        </div>
      </div>
    )
  }

  const steps = recipe.steps as Step[]
  const currentStepData = steps[currentStep]
  const isLastStep = currentStep >= steps.length - 1

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                🍳 {recipe.title}
              </h1>
              <p className="text-gray-600">Cook Room • {participants.length} participants</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={testRealtime}
                className="btn-secondary text-xs"
              >
                🧪 Test Real-time
              </button>
              <button
                onClick={() => navigator.clipboard.writeText(window.location.href)}
                className="btn-secondary"
              >
                📋 Share Room
              </button>
              <button
                onClick={() => router.push('/recipes')}
                className="btn-secondary"
              >
                Leave Room
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid lg:grid-cols-4 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-3 space-y-6">
            {/* Real-time Status */}
            <div className="card bg-blue-50 border-blue-200">
              <h3 className="text-sm font-semibold text-blue-900 mb-2">Real-time Status</h3>
              <div className="text-xs text-blue-700 space-y-1">
                <div>Status: <span className="font-mono">{realtimeStatus}</span></div>
                <div>Room ID: <span className="font-mono">{roomId}</span></div>
                <div>Current Step: <span className="font-mono">{currentStep}</span></div>
                <div>Participants: <span className="font-mono">{participants.length}</span></div>
              </div>
            </div>

            {/* Timer */}
            {timer && timer.active && (
              <div className="card text-center">
                <div className={`timer-display ${
                  timer.seconds <= 60 ? 'timer-warning' : 
                  timer.seconds <= 0 ? 'timer-complete' : 'timer-active'
                }`}>
                  {formatTime(timer.seconds)}
                </div>
                <p className="text-sm text-gray-600 mt-2">
                  Timer started by {timer.startedBy}
                </p>
              </div>
            )}

            {/* Current Step */}
            <div className="step-card active">
              <div className="flex justify-between items-start mb-4">
                <h2 className="text-xl font-semibold">
                  Step {currentStep + 1} of {steps.length}
                </h2>
                {currentStepData?.duration_minutes && (
                  <button
                    onClick={() => startTimer(currentStepData.duration_minutes!)}
                    className="btn-timer"
                  >
                    ⏰ {currentStepData.duration_minutes}m
                  </button>
                )}
              </div>
              
              <p className="text-lg mb-4">
                {currentStepData?.instruction}
              </p>
              
              {currentStepData?.ingredients && currentStepData.ingredients.length > 0 && (
                <div className="mb-4">
                  <h3 className="font-medium mb-2">Ingredients needed:</h3>
                  <ul className="list-disc list-inside text-gray-600 space-y-1">
                    {currentStepData.ingredients.map((ingredient, idx) => (
                      <li key={idx}>{ingredient}</li>
                    ))}
                  </ul>
                </div>
              )}
              
              <div className="flex gap-3">
                <button
                  onClick={prevStep}
                  disabled={currentStep === 0}
                  className="btn-secondary disabled:opacity-50"
                >
                  ← Previous
                </button>
                <button
                  onClick={nextStep}
                  disabled={isLastStep}
                  className="btn-primary"
                >
                  {isLastStep ? '✅ Complete!' : 'Next Step →'}
                </button>
              </div>
            </div>

            {/* All Steps Overview */}
            <div className="card">
              <h3 className="text-lg font-semibold mb-4">All Steps</h3>
              <div className="space-y-2">
                {steps.map((step, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded border-l-4 ${
                      idx === currentStep ? 'border-l-orange-500 bg-orange-50' :
                      idx < currentStep ? 'border-l-green-500 bg-green-50' :
                      'border-l-gray-300 bg-gray-50'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-medium">Step {idx + 1}</span>
                      {step.duration_minutes && (
                        <span className="text-sm text-gray-600">{step.duration_minutes}m</span>
                      )}
                    </div>
                    <p className="text-sm text-gray-600 mt-1">{step.instruction}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Participants */}
            <div className="card">
              <h3 className="text-lg font-semibold mb-4">
                👥 Participants ({participants.length})
              </h3>
              <div className="space-y-3">
                {participants.map((participant) => (
                  <div key={participant.user_id} className="flex justify-between items-center">
                    <div className="flex items-center space-x-2">
                      <div className="presence-online"></div>
                      <span className="text-sm font-medium">
                        {getParticipantName(participant)}
                        {participant.user_id === user?.id && ' (You)'}
                      </span>
                    </div>
                    <span className="text-xs text-gray-500">
                      Step {participant.current_step + 1}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recipe Info */}
            <div className="card">
              <h3 className="text-lg font-semibold mb-3">Recipe Info</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Time:</span>
                  <span>{recipe.total_minutes}m</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Servings:</span>
                  <span>{recipe.servings}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Steps:</span>
                  <span>{steps.length}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
