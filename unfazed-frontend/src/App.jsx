import { Leaf } from 'lucide-react'

function App() {
  return (
    <div className="min-h-screen bg-[#F8F9F5] flex flex-col items-center justify-center">

      <div className="bg-[#DCEDE4] p-5 rounded-3xl">
        <Leaf size={48} color="#386658" />
      </div>

      <h1 className="text-6xl font-bold text-[#386658] mt-6">
        Unfazed
      </h1>

      <p className="text-gray-500 text-lg mt-4 text-center px-6">
        A calmer space for better mental healthcare.
      </p>

      <button className="mt-8 bg-[#386658] text-white px-8 py-3 rounded-full hover:bg-[#294C42] transition-all duration-300 cursor-pointer">
        Get Started
      </button>

    </div>
  )
}

export default App