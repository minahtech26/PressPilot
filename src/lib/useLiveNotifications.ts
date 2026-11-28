import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from './supabase'

export type LiveNotificationStatus = 'connecting' | 'connected' | 'disconnected' | 'disabled'

export function useLiveNotifications(shopId: string) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<LiveNotificationStatus>(supabase ? 'connecting' : 'disabled')

  useEffect(() => {
    if (!supabase) {
      setStatus('disabled')
      return
    }
    setStatus('connecting')
    const channel = supabase
      .channel(`live-notifications:${shopId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: `shop_id=eq.${shopId}`,
      }, () => {
        void queryClient.invalidateQueries({ queryKey: ['notifications', shopId] })
        void queryClient.invalidateQueries({ queryKey: ['notification-count', shopId] })
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setStatus('connected')
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setStatus('disconnected')
        }
      })

    return () => {
      void supabase?.removeChannel(channel)
    }
  }, [queryClient, shopId])

  return status
}
