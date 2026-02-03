import * as React from "react"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label" // Pastikan ada komponen Label shadcn
import { Card, CardContent } from "@/components/ui/card"
import useAuthStore from "@/stores/authStore"
import { AlertCircle, Factory } from "lucide-react"

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const navigate = useNavigate()
  
  // Ambil action login dan state isLoading langsung dari Store
  const { login, isLoading } = useAuthStore()
  
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    // Panggil fungsi login dari Store (Logic API ada di sana)
    const result = await login(username, password)

    if (result.success) {
      // Jika sukses, redirect ke dashboard
      // Token & User data sudah otomatis disimpan oleh Store
      navigate("/")
    } else {
      // Jika gagal, tampilkan pesan error dari backend
      setError(result.message || "Login failed")
    }
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="overflow-hidden">
        <CardContent className="grid p-0 md:grid-cols-2">
          {/* --- KOLOM KIRI: FORM --- */}
          <form onSubmit={handleSubmit} className="p-6 md:p-8">
            <div className="flex flex-col gap-6">
              
              {/* Header */}
              <div className="flex flex-col items-center gap-2 text-center">
                <h1 className="text-2xl font-bold flex items-center gap-2">
                    <Factory className="h-6 w-6" /> MRP System
                </h1>
                <p className="text-muted-foreground text-balance">
                  Masuk dengan akun karyawan Anda
                </p>
              </div>

              {/* Error Alert Box */}
              {error && (
                <div className="bg-destructive/15 text-destructive text-sm p-3 rounded-md flex items-center gap-2 border border-destructive/20">
                  <AlertCircle size={16} />
                  <span>{error}</span>
                </div>
              )}

              {/* Inputs */}
              <div className="grid gap-2">
                <Label htmlFor="username">Username / Employee ID</Label>
                <Input
                  id="username"
                  type="text"
                  placeholder="johndoe"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={isLoading}
                />
              </div>

              <div className="grid gap-2">
                <div className="flex items-center">
                  <Label htmlFor="password">Password</Label>
                  {/* Fitur Forgot Password (Placeholder) */}
                  <a
                    href="#"
                    onClick={(e) => e.preventDefault()}
                    className="ml-auto text-sm underline-offset-2 hover:underline text-muted-foreground"
                  >
                    Lupa password?
                  </a>
                </div>
                <Input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                />
              </div>

              {/* Submit Button */}
              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? (
                    <>Processing...</>
                ) : (
                    "Login"
                )}
              </Button>

              {/* Footer text */}
              <div className="text-center text-xs text-muted-foreground mt-2">
                 Protected by Corporate Security Policy
              </div>
            </div>
          </form>

          {/* --- KOLOM KANAN: GAMBAR --- */}
          <div className="relative hidden bg-muted md:block">
            <div className="absolute inset-0 h-full w-full bg-zinc-900 flex items-center justify-center text-zinc-400">
                {/* Ganti dengan <img> jika sudah ada aset gambar */}
                <div className="text-center p-6">
                    <Factory className="h-16 w-16 mx-auto mb-4 opacity-50" />
                    <h3 className="text-lg font-semibold text-white">Enterprise Resource Planning</h3>
                    <p className="text-sm mt-2">Manage production, inventory, and HR seamlessly.</p>
                </div>
            </div>
          </div>
          
        </CardContent>
      </Card>
      
      <div className="text-muted-foreground text-center text-xs">
        &copy; {new Date().getFullYear()} Your Company Name. All rights reserved.
      </div>
    </div>
  )
}