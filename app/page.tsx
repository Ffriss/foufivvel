'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { ArrowRight, LayoutGrid, Receipt, Shirt, Truck, Waves } from 'lucide-react'
import { supabase } from './lib/supabase'
import ProductCard, { CATEGORY_LABELS, type Product } from './components/ProductCard'

const FILTERS = [{ slug: '', label: 'ทั้งหมด' }, ...Object.entries(CATEGORY_LABELS).map(([slug, label]) => ({ slug, label }))]

const INFO = [
  { icon: Shirt, title: 'ชิ้นเดียว', text: 'สินค้าแต่ละตัวมีจำนวน 1' },
  { icon: Receipt, title: 'โอนแล้วแนบสลิป', text: 'ชำระเงินด้วยการโอน' },
  { icon: Truck, title: 'ติดตามพัสดุ', text: 'ดูเลขพัสดุได้ในหน้าออเดอร์' },
]

export default function Home() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('')

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        // เรียงตาม ID เพื่อให้ของใหม่ขึ้นก่อน
        const { data, error } = await supabase.from('products').select('*').order('id', { ascending: false })
        if (error) throw error
        if (data) {
          // สินค้าที่ขายแล้วไปอยู่ท้ายสุดเสมอ
          const available = data.filter((item) => !item.is_sold)
          const soldOut = data.filter((item) => item.is_sold)
          setProducts([...available, ...soldOut])
        }
      } catch (err) {
        console.error('Error fetching:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchProducts()
  }, [])

  const visible = filter ? products.filter((p) => p.category === filter) : products

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-7 pb-20">
      {/* Hero */}
      <section className="bg-white rounded-[20px] mt-2.5 p-7 md:p-14 grid md:grid-cols-2 gap-10 md:gap-12 items-center">
        <div>
          <span className="inline-flex items-center gap-2 bg-canvas px-3.5 py-1.5 rounded-full text-[13px] text-mute">
            <Waves size={16} strokeWidth={1.75} /> Surfwear / Skate มือสอง
          </span>
          <h1 className="text-3xl md:text-[42px] font-semibold leading-tight mt-5 mb-3.5">
            เสื้อมือสองคัดทีละตัว
            <br />
            ทุกตัวมีชิ้นเดียว
          </h1>
          <p className="text-mute max-w-[34ch]">เสื้อยืด ฮู้ดดี้ และสเวตเตอร์แนวเซิร์ฟและสเก็ต ขายแล้วไม่มีซ้ำ</p>
          <div className="flex flex-wrap gap-2.5 mt-7">
            <Link href="/shop" className="inline-flex items-center gap-2 bg-ink text-white px-5 py-3 rounded-full font-medium no-underline hover:bg-black transition-colors">
              ดูสินค้าทั้งหมด <ArrowRight size={18} strokeWidth={1.75} />
            </Link>
            <Link href="/categories" className="inline-flex items-center gap-2 bg-canvas text-ink px-5 py-3 rounded-full font-medium no-underline hover:bg-line transition-colors">
              <LayoutGrid size={18} strokeWidth={1.75} /> หมวดหมู่
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-[1.3fr_1fr] grid-rows-2 gap-3 h-72 md:h-96">
          <img src="/tshirt1.png" alt="เสื้อยืดลายเซิร์ฟมือสอง" className="row-span-2 w-full h-full object-cover rounded-[14px]" />
          <img src="/hoodie.png" alt="ฮู้ดดี้สเก็ตมือสอง" className="w-full h-full object-cover rounded-[14px]" />
          <img src="/sweater.png" alt="สเวตเตอร์แบรนด์เซิร์ฟมือสอง" className="w-full h-full object-cover rounded-[14px]" />
        </div>
      </section>

      {/* Shop facts */}
      <section className="grid md:grid-cols-3 gap-3.5 mt-3.5">
        {INFO.map(({ icon: Icon, title, text }) => (
          <div key={title} className="bg-white rounded-2xl px-5 py-5 flex items-center gap-3.5">
            <span className="w-11 h-11 rounded-xl bg-canvas flex items-center justify-center shrink-0">
              <Icon size={20} strokeWidth={1.75} />
            </span>
            <div>
              <p className="font-medium">{title}</p>
              <p className="text-sm text-mute">{text}</p>
            </div>
          </div>
        ))}
      </section>

      {/* New arrivals */}
      <div className="flex flex-wrap justify-between items-end gap-4 mt-14 mb-4">
        <h2 className="text-2xl font-semibold">สินค้าใหม่</h2>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.slug || 'all'}
              type="button"
              onClick={() => setFilter(f.slug)}
              className={`px-3.5 py-1.5 rounded-full text-sm border-none cursor-pointer transition-colors ${
                filter === f.slug ? 'bg-ink text-white' : 'bg-white text-mute hover:text-ink'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl p-2.5">
              <div className="aspect-[4/5] rounded-xl bg-canvas animate-pulse" />
              <div className="h-4 w-2/3 bg-canvas rounded mt-3.5 mb-2 animate-pulse" />
            </div>
          ))}
        </div>
      ) : visible.length > 0 ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {visible.map((item) => (
            <ProductCard key={item.id} product={item} />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl py-24 text-center text-mute">
          {products.length === 0 ? 'ยังไม่มีสินค้า' : 'ยังไม่มีสินค้าในหมวดนี้'}
        </div>
      )}
    </div>
  )
}
