import { Choice } from '../Choice'
import { useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import {
  Leaf,
  CalendarDays,
  Users,
  IndianRupee,
  ArrowRight
} from 'lucide-react'

import {
  AreaChart,
  Area,
  XAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid
} from 'recharts'

function ForTherapists() {
  const [period, setPeriod] = useState('Monthly')
  const reduceMotion = useReducedMotion()

  const monthlyData = [
    { name: 'Jan', revenue: 12000 },
    { name: 'Feb', revenue: 18000 },
    { name: 'Mar', revenue: 15000 },
    { name: 'Apr', revenue: 26000 },
    { name: 'May', revenue: 23000 },
    { name: 'Jun', revenue: 34500 }
  ]

  const weeklyData = [
    { name: 'Mon', revenue: 1500 },
    { name: 'Tue', revenue: 2500 },
    { name: 'Wed', revenue: 1800 },
    { name: 'Thu', revenue: 3500 },
    { name: 'Fri', revenue: 2800 },
    { name: 'Sat', revenue: 4500 },
    { name: 'Sun', revenue: 2000 }
  ]

  const data = period === 'Monthly'
    ? monthlyData
    : weeklyData

  const stats = [
    {
      icon: CalendarDays,
      title: 'Upcoming',
      value: '12'
    },
    {
      icon: Users,
      title: 'Active Clients',
      value: '48'
    },
    {
      icon: IndianRupee,
      title: 'June Revenue',
      value: '₹34,500'
    }
  ]

  return (
    <section
      id="therapists"
      className="bg-gradient-to-br from-[#E5EBDD] to-[#F5F5EB] py-24 px-6 overflow-hidden scroll-mt-20"
    >

      <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 items-center">

        {/* Dashboard Preview */}

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="bg-white rounded-3xl shadow-2xl p-5 md:p-8 border border-white min-w-0"
        >

          {/* Dashboard Header */}

          <div className="flex justify-between items-center mb-7">

            <div className="flex items-center gap-2">
              <Leaf className="text-primary" size={24} />

              <span className="font-heading text-2xl font-bold text-forest">
                Unfazed
              </span>
            </div>

            <span className="text-xs bg-sage text-forest px-3 py-2 rounded-full">
              Demo Preview
            </span>

          </div>

          <h3 className="text-2xl font-semibold text-forest">
            Good morning, Dr. Sharma
          </h3>

          <p className="text-gray-500 text-sm mt-2 mb-6">
            Here's an overview of your practice.
          </p>

          {/* Statistics Cards */}

          <div className="grid grid-cols-3 gap-2 md:gap-4 mb-8">

            {stats.map((stat) => {
              const Icon = stat.icon

              return (
                <div
                  key={stat.title}
                  className="bg-ivory rounded-2xl p-2 md:p-4 motion-safe:hover:-translate-y-1 hover:shadow-md transition-all duration-300"
                >
                  <Icon size={21} className="text-primary mb-3" />

                  <p className="text-[11px] md:text-xs text-gray-500">
                    {stat.title}
                  </p>

                  <p className="text-sm md:text-xl font-bold text-forest mt-2">
                    {stat.value}
                  </p>
                </div>
              )
            })}

          </div>

          {/* Revenue Chart */}

          <div className="flex justify-between items-center mb-6">

            <h4 className="font-bold text-forest">
              Revenue
            </h4>

            <Choice
              aria-label="Revenue period"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="bg-ivory text-sm px-3 py-2 rounded-lg cursor-pointer text-forest"
            >
              <option>Monthly</option>
              <option>Weekly</option>
            </Choice>

          </div>

          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={data}>

              <defs>
                <linearGradient
                  id="revenueGradient"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="#386658"
                    stopOpacity={0.35}
                  />

                  <stop
                    offset="100%"
                    stopColor="#386658"
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>

              <CartesianGrid
                strokeDasharray="4 4"
                vertical={false}
                stroke="#E5E7EB"
              />

              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                fontSize={12}
              />

              <Tooltip
                formatter={(value) => [
                  `₹${Number(value).toLocaleString('en-IN')}`,
                  'Revenue'
                ]}
                contentStyle={{
                  borderRadius: '14px',
                  border: 'none',
                  boxShadow: '0 4px 20px #00000015'
                }}
              />

              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#386658"
                strokeWidth={3}
                fill="url(#revenueGradient)"
                isAnimationActive={!reduceMotion}
                animationDuration={1500}
                activeDot={{ r: 6 }}
              />

            </AreaChart>
          </ResponsiveContainer>

        </motion.div>

        {/* Right Side Content */}

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, x: 35 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
        >

          <p className="uppercase tracking-[0.25em] text-sm font-semibold text-primary mb-6">
            For Therapists
          </p>

          <h2 className="text-5xl md:text-6xl font-semibold text-forest leading-tight">
            Your practice,
            <br />
            in one place.
          </h2>

          <p className="text-lg text-gray-600 leading-relaxed mt-7 max-w-md">
            Manage your clients, appointments, session notes
            and earnings from one thoughtfully designed
            dashboard. Spend less time on administration
            and more time caring for people.
          </p>

          <a
            href="/dashboard"
            className="group inline-flex items-center gap-3 bg-forest text-white rounded-full px-7 py-4 mt-9 hover:bg-primary motion-safe:hover:-translate-y-1 transition-all duration-300"
          >
            Explore Dashboard

            <ArrowRight
              size={20}
              className="motion-safe:group-hover:translate-x-1 transition-transform"
            />
          </a>

        </motion.div>

      </div>
    </section>
  )
}

export default ForTherapists