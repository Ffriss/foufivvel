'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../lib/supabase'

/**
 * ป้องกันทุกหน้าใต้ /admin: แสดงเนื้อหาเฉพาะผู้ใช้ที่ role = admin
 * หน้าลูกจะไม่ถูก render (จึงไม่ดึงข้อมูล) จนกว่าจะยืนยันสิทธิ์เสร็จ
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [allowed, setAllowed] = useState(false)

  useEffect(() => {
    let active = true

    const verify = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!active) return
      if (user?.user_metadata?.role === 'admin') {
        setAllowed(true)
      } else {
        setAllowed(false)
        router.replace('/')
      }
    }

    verify()

    // ออกจากระบบหรือสลับบัญชีระหว่างอยู่ในหน้า admin → เช็คใหม่
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' || event === 'SIGNED_IN' || event === 'USER_UPDATED') verify()
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [router])

  if (!allowed) {
    return (
      <div className="p-20 text-center font-black uppercase tracking-widest text-zinc-300 text-xs">
        Checking access...
      </div>
    )
  }

  return <>{children}</>
}
