'use client'
import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { supabase } from '../lib/supabase'
import Link from 'next/link'
import { ShoppingBag, ArrowLeft } from 'lucide-react'
import ProductCard, { CATEGORY_LABELS, type Product } from '../components/ProductCard'

function ShopContent() {
  const searchParams = useSearchParams()
  
  const categoryFilter = searchParams.get('category') || ''
  const searchFilter = searchParams.get('search') || ''
  
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true)
      try {
        let query = supabase.from('products').select('*')
        
        if (categoryFilter) {
          query = query.eq('category', categoryFilter)
        }
        
        if (searchFilter) {
          query = query.ilike('name', `%${searchFilter}%`) 
        }
        
        const { data, error } = await query.order('id', { ascending: false })
        
        if (error) throw error

        if (data) {
          // 🌟 Logic: แยกสินค้าที่ยังไม่ขาย และขายแล้วออกจากกัน เพื่อเอาของหมดไปไว้หลังสุด
          const available = data.filter(item => !item.is_sold)
          const soldOut = data.filter(item => item.is_sold)
          setProducts([...available, ...soldOut])
        }
      } catch (err) {
        console.error("Error fetching products:", err)
      } finally {
        setLoading(false)
      }
    }

    fetchProducts()
  }, [categoryFilter, searchFilter]) 

  const title = searchFilter
    ? `ค้นหา: ${searchFilter}`
    : categoryFilter
      ? CATEGORY_LABELS[categoryFilter] ?? categoryFilter
      : 'สินค้าทั้งหมด'

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-7 pb-20 text-ink">
      <div className="bg-white rounded-[20px] mt-2.5 px-7 py-8 md:px-10">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-mute hover:text-ink no-underline transition-colors">
          <ArrowLeft size={16} strokeWidth={1.75} /> กลับหน้าแรก
        </Link>
        <h1 className="text-3xl font-semibold mt-4">{title}</h1>
        <p className="text-sm text-mute mt-1">{loading ? 'กำลังโหลด...' : `${products.length} รายการ`}</p>

        <div className="flex flex-wrap gap-2 mt-6">
          {[{ slug: '', label: 'ทั้งหมด' }, ...Object.entries(CATEGORY_LABELS).map(([slug, label]) => ({ slug, label }))].map((c) => (
            <Link
              key={c.slug || 'all'}
              href={c.slug ? `/shop?category=${c.slug}` : '/shop'}
              className={`px-3.5 py-1.5 rounded-full text-sm no-underline transition-colors ${
                !searchFilter && categoryFilter === c.slug ? 'bg-ink text-white' : 'bg-canvas text-mute hover:text-ink'
              }`}
            >
              {c.label}
            </Link>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mt-3.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl p-2.5">
              <div className="aspect-[4/5] rounded-xl bg-canvas animate-pulse" />
              <div className="h-4 w-2/3 bg-canvas rounded mt-3.5 mb-2 animate-pulse" />
            </div>
          ))}
        </div>
      ) : products.length > 0 ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mt-3.5">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl py-24 mt-3.5 text-center">
          <ShoppingBag className="mx-auto text-line mb-4" size={44} strokeWidth={1.5} />
          <p className="text-mute">{searchFilter ? `ไม่พบสินค้าที่ตรงกับ "${searchFilter}"` : 'ยังไม่มีสินค้าในหมวดนี้'}</p>
          <Link href="/shop" className="inline-block mt-5 px-5 py-2.5 rounded-full bg-ink text-white text-sm no-underline">
            ดูสินค้าทั้งหมด
          </Link>
        </div>
      )}
    </div>
  )
}

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="min-h-screen"></div>}>
      <ShopContent />
    </Suspense>
  )
}
