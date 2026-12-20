'use client'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'
import Link from 'next/link'
import { Search, ShoppingBag, User, Package, LayoutDashboard } from 'lucide-react'
import { useCart } from '../context/CartContext'
import { useRouter, usePathname } from 'next/navigation'

export default function Navbar() {
  const [userRole, setUserRole] = useState<string | null>(null)
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [hasNewTracking, setHasNewTracking] = useState(false)
  // เพิ่มทุกครั้งที่ผู้ใช้กดดูออเดอร์ ใช้ทิ้งผลเช็คเลขพัสดุที่ค้างอยู่
  const viewedVersion = useRef(0)
  const { cart } = useCart() 
  const router = useRouter()
  const pathname = usePathname()

  const cartCount = cart.length

  useEffect(() => {
    const checkUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        setIsLoggedIn(true)
        setUserId(user.id)
        setUserRole(user.user_metadata?.role || 'user')
        checkTrackingStatus(user.id)
      }
    }
    checkUser()

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        setIsLoggedIn(true)
        setUserId(session.user.id)
        setUserRole(session.user.user_metadata?.role || 'user')
        checkTrackingStatus(session.user.id)
      } else {
        setIsLoggedIn(false)
        setUserRole(null)
        setUserId(null)
        setHasNewTracking(false)
      }
    })

    // 🌟 Real-time: ฟังการอัปเดตเลขพัสดุ
    const ordersSubscription = supabase
      .channel('navbar-tracking-check')
      .on('postgres_changes', { 
        event: 'UPDATE', 
        schema: 'public', 
        table: 'orders' 
      }, (payload) => {
        // ถ้าเลขพัสดุมีการอัปเดต และเป็นของ User คนนี้
        if (payload.new.user_id === userId && payload.new.tracking_number) {
          // ตรวจสอบกับ localStorage ว่าเป็นเลขใหม่จริงๆ หรือไม่
          const viewedIds = JSON.parse(localStorage.getItem('viewed_tracking_ids') || '[]')
          if (!viewedIds.includes(payload.new.id)) {
            setHasNewTracking(true)
          }
        }
      })
      .subscribe()

    return () => {
      authListener.subscription.unsubscribe()
      supabase.removeChannel(ordersSubscription)
    }
  }, [userId])

  // ฟังก์ชันเช็คสถานะตอนโหลดหน้า/รีเฟรช
  const checkTrackingStatus = async (uid: string) => {
    const version = viewedVersion.current
    const { data: orders } = await supabase
      .from('orders')
      .select('id, tracking_number')
      .eq('user_id', uid)
      .not('tracking_number', 'is', null)

    // ผู้ใช้กดเมนู Orders ระหว่างรอผล → ผลนี้เก่าแล้ว ห้ามเปิดจุดแจ้งเตือนกลับมา
    if (version !== viewedVersion.current) return

    if (orders && orders.length > 0) {
      // 🌟 ตรวจสอบว่า ID ออเดอร์ที่มีเลขพัสดุเหล่านี้ เคยถูกคลิกดูไปหรือยัง
      const viewedIds = JSON.parse(localStorage.getItem('viewed_tracking_ids') || '[]')
      const hasUnseen = orders.some(order => !viewedIds.includes(order.id))
      
      if (hasUnseen) {
        setHasNewTracking(true)
      }
    }
  }

  // 🌟 ฟังก์ชันจัดการเมื่อคลิกที่เมนู Orders
  const handleOrdersClick = async () => {
    viewedVersion.current++
    setHasNewTracking(false)
    if (!userId) return

    // ดึงออเดอร์ทั้งหมดที่มีเลขพัสดุ ณ ตอนนี้
    const { data: orders } = await supabase
      .from('orders')
      .select('id')
      .eq('user_id', userId)
      .not('tracking_number', 'is', null)

    if (orders) {
      // บันทึก ID ออเดอร์เหล่านี้ลง localStorage เพื่อจำว่า "ดูแล้ว"
      const currentIds = orders.map(o => o.id)
      localStorage.setItem('viewed_tracking_ids', JSON.stringify(currentIds))
    }
    // การเช็คที่เริ่มก่อนบันทึกเสร็จก็ถือว่าเก่าเช่นกัน
    viewedVersion.current++
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      router.push(`/shop?search=${searchQuery}`) 
      setSearchQuery('')
    }
  }

  const navLinks = [
    { href: '/', label: 'สินค้าใหม่' },
    { href: '/categories', label: 'หมวดหมู่' },
    { href: '/about', label: 'เกี่ยวกับเรา' },
    { href: '/contact', label: 'ติดต่อ' },
  ]

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href))

  const iconBtn = 'relative w-10 h-10 rounded-xl flex items-center justify-center text-ink hover:bg-canvas transition-colors no-underline'

  return (
    <header className="sticky top-0 z-50 bg-canvas/85 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 md:px-7 py-3.5">
        <nav className="bg-white rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] h-16 px-4 md:px-5 flex items-center justify-between gap-4">
          <Link href="/" className="font-semibold tracking-[0.14em] text-ink no-underline shrink-0">
            FOUFIVVEL
          </Link>

          <div className="hidden md:flex items-center gap-1.5">
            {navLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`px-3.5 py-1.5 rounded-full text-[15px] no-underline transition-colors ${
                  isActive(l.href) ? 'bg-canvas text-ink' : 'text-mute hover:text-ink'
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-1">
            {userRole === 'admin' && (
              <Link
                href="/admin/add/dashboard"
                className="hidden lg:inline-flex items-center gap-1.5 mr-2 px-3.5 py-1.5 rounded-full bg-canvas text-ink text-xs font-medium no-underline hover:bg-ink hover:text-white transition-colors"
              >
                <LayoutDashboard size={14} strokeWidth={1.75} />
                DASHBOARD
              </Link>
            )}

            <form onSubmit={handleSearch} className="relative flex items-center group">
              <input
                type="text"
                placeholder="SEARCH..."
                aria-label="ค้นหาสินค้า"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-0 opacity-0 group-hover:w-44 md:group-hover:w-60 focus:w-44 md:focus:w-60 group-hover:opacity-100 focus:opacity-100 group-hover:pl-4 focus:pl-4 pr-10 h-10 bg-canvas rounded-xl outline-none text-sm text-ink placeholder:text-mute transition-all duration-300 ease-out"
              />
              <button type="submit" aria-label="ค้นหา" className="absolute right-0 w-10 h-10 rounded-xl flex items-center justify-center text-ink bg-transparent border-none cursor-pointer">
                <Search size={20} strokeWidth={1.75} />
              </button>
            </form>

            <Link href={isLoggedIn ? '/profile' : '/login'} className={iconBtn} aria-label="บัญชี">
              <User size={20} strokeWidth={1.75} />
            </Link>

            {isLoggedIn && (
              <Link
                href="/orders"
                className={iconBtn}
                title="ออเดอร์ของฉัน"
                aria-label="ออเดอร์ของฉัน"
                onClick={handleOrdersClick} // บันทึกว่าดูเลขพัสดุแล้ว
              >
                <Package size={20} strokeWidth={1.75} />
                {hasNewTracking && (
                  <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500 border border-white"></span>
                  </span>
                )}
              </Link>
            )}

            <Link href="/cart" className={iconBtn} aria-label="ตะกร้า">
              <ShoppingBag size={20} strokeWidth={1.75} />
              {cartCount > 0 && (
                <span className="absolute top-1 right-0.5 bg-ink text-white text-[10px] min-w-4 h-4 px-1 flex items-center justify-center rounded-full font-medium">
                  {cartCount}
                </span>
              )}
            </Link>
          </div>
        </nav>

        <div className="md:hidden flex gap-1.5 mt-2 overflow-x-auto">
          {navLinks.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-sm no-underline ${
                isActive(l.href) ? 'bg-ink text-white' : 'bg-white text-mute'
              }`}
            >
              {l.label}
            </Link>
          ))}
        </div>
      </div>
    </header>
  )
}
