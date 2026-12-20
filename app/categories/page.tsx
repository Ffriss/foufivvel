'use client'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'

const categories = [
  { name: 'All Collection', slug: '', description: 'สินค้าทั้งหมด', image: '/al.png' },
  { name: 'T-Shirts', slug: 'tshirt', description: 'เสื้อยืด', image: '/tshirt1.png' },
  { name: 'Hoodies', slug: 'hoodie', description: 'ฮู้ดดี้', image: '/hoodie.png' },
  { name: 'Sweaters', slug: 'sweater', description: 'สเวตเตอร์', image: '/sweater.png' },
]

export default function CategoriesPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 md:px-7 pb-20 text-ink">
      <div className="bg-white rounded-[20px] mt-2.5 px-7 py-8 md:px-10">
        <h1 className="text-3xl font-semibold">หมวดหมู่</h1>
        <p className="text-sm text-mute mt-1">เลือกดูเสื้อมือสองตามประเภท</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mt-3.5">
        {categories.map((cat) => (
          <Link
            key={cat.name}
            href={cat.slug ? `/shop?category=${cat.slug}` : '/shop'}
            className="group block bg-white rounded-2xl p-2.5 no-underline text-ink transition-shadow duration-300 hover:shadow-[0_8px_24px_rgba(0,0,0,0.06)]"
          >
            <div className="aspect-[4/5] rounded-xl overflow-hidden bg-canvas">
              <img
                src={cat.image}
                alt={cat.name}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                onError={(e) => (e.currentTarget.style.visibility = 'hidden')}
              />
            </div>
            <div className="flex justify-between items-center px-1.5 pt-3 pb-1.5">
              <div>
                <h2 className="text-[15px] font-medium">{cat.name}</h2>
                <p className="text-[13px] text-mute">{cat.description}</p>
              </div>
              <span className="w-9 h-9 rounded-full bg-canvas flex items-center justify-center transition-colors group-hover:bg-ink group-hover:text-white">
                <ArrowUpRight size={18} strokeWidth={1.75} />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
