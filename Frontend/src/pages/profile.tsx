import { useState, useEffect } from "react"
import useAuthStore from "@/stores/authStore"
import api from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Loader2, CheckCircle2, AlertCircle, UserCog, Lock } from "lucide-react"
import { AxiosError } from "axios" // Import AxiosError untuk handling error type safe

// Interface untuk Payload Update agar tidak pakai 'any'
interface ProfileUpdatePayload {
    first_name?: string;
    last_name?: string;
    email?: string;
    password?: string;
}

export default function ProfilePage() {
  const { user, fetchMe } = useAuthStore()
  
  const [formData, setFormData] = useState({
    first_name: "",
    last_name: "",
    email: "",
  })

  const [passData, setPassData] = useState({
    password: "",
    confirmPassword: ""
  })

  const [isLoading, setIsLoading] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null)

  useEffect(() => {
    if (user) {
      setFormData({
        first_name: user.first_name || "",
        last_name: user.last_name || "",
        email: user.email || "",
      })
    }
  }, [user])

  const getInitials = (name: string) => {
    return name ? name.split(" ").map((n) => n[0]).join("").toUpperCase().substring(0, 2) : "ME"
  }

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setMessage(null)

    if (passData.password && passData.password !== passData.confirmPassword) {
      setMessage({ type: 'error', text: "Password baru dan konfirmasi tidak cocok." })
      setIsLoading(false)
      return
    }

    try {
      // Gunakan interface Payload yang sudah dibuat
      const payload: ProfileUpdatePayload = {}

      if (user?.is_superuser) {
        payload.first_name = formData.first_name
        payload.last_name = formData.last_name
        payload.email = formData.email
      }

      if (passData.password) {
        payload.password = passData.password
      }

      if (Object.keys(payload).length === 0) {
        setMessage({ type: 'error', text: "Tidak ada data yang diubah." })
        setIsLoading(false)
        return
      }

      // Pastikan user.id ada sebelum request
      if (user?.id) {
          await api.patch(`/core/users/${user.id}/`, payload)
          await fetchMe()
          setPassData({ password: "", confirmPassword: "" })
          setMessage({ type: 'success', text: "Profil berhasil diperbarui." })
      }
    } catch (err) {
      // Casting error ke AxiosError agar TypeScript mengerti struktur .response
      const error = err as AxiosError<{ detail: string }>;
      console.error(error)
      const errorMsg = error.response?.data?.detail || "Gagal memperbarui profil."
      setMessage({ type: 'error', text: errorMsg })
    } finally {
      setIsLoading(false)
    }
  }

  if (!user) return null

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8 max-w-5xl mx-auto w-full">
      
      <div className="flex items-center gap-4">
        <Avatar className="h-20 w-20 border-2 border-primary/20">
          <AvatarImage src="" />
          <AvatarFallback className="text-xl bg-primary/10 text-primary font-bold">
            {getInitials(user.full_name || user.username)}
          </AvatarFallback>
        </Avatar>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{user.full_name || user.username}</h1>
          <div className="flex items-center gap-2 text-muted-foreground mt-1">
            <Badge variant="outline" className="text-xs">
              {/* TypeScript sekarang tahu department adalah object atau null */}
              {user.department?.name || "No Department"}
            </Badge>
            <span>•</span>
            {/* TypeScript sekarang tahu employee_id ada di interface */}
            <span className="text-sm">ID: {user.employee_id || "-"}</span>
          </div>
        </div>
      </div>

      {message && (
        <Alert variant={message.type === 'error' ? "destructive" : "default"} className={message.type === 'success' ? "border-green-500 text-green-700 bg-green-50" : ""}>
          {message.type === 'error' ? <AlertCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4 text-green-600" />}
          <AlertTitle>{message.type === 'error' ? "Error" : "Success"}</AlertTitle>
          <AlertDescription>
            {message.text}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCog className="h-5 w-5" /> Informasi Dasar
            </CardTitle>
            <CardDescription>
              Detail informasi akun Anda. 
              {!user.is_superuser && " Hubungi admin untuk mengubah data pribadi."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form id="profile-form" onSubmit={handleUpdateProfile} className="grid gap-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="first_name">First Name</Label>
                  <Input 
                    id="first_name" 
                    value={formData.first_name} 
                    onChange={(e) => setFormData({...formData, first_name: e.target.value})}
                    disabled={!user.is_superuser || isLoading} 
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="last_name">Last Name</Label>
                  <Input 
                    id="last_name" 
                    value={formData.last_name} 
                    onChange={(e) => setFormData({...formData, last_name: e.target.value})}
                    disabled={!user.is_superuser || isLoading} 
                  />
                </div>
              </div>
              
              <div className="grid gap-2">
                <Label htmlFor="username">Username</Label>
                <Input value={user.username} disabled className="bg-muted" />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="email">Email</Label>
                <Input 
                  id="email" 
                  type="email"
                  value={formData.email} 
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                  disabled={!user.is_superuser || isLoading} 
                />
              </div>

              <div className="grid gap-2 mt-2">
                 <Label>Assigned Roles</Label>
                 <div className="flex flex-wrap gap-2">
                    {/* Typescript sekarang tahu roles adalah string[] */}
                    {user.roles && user.roles.length > 0 ? (
                        user.roles.map((role, idx) => (
                            <Badge key={idx} variant="secondary">
                                {role} 
                            </Badge>
                        ))
                    ) : (
                        <span className="text-sm text-muted-foreground">- No Roles -</span>
                    )}
                 </div>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5" /> Keamanan
            </CardTitle>
            <CardDescription>
              Perbarui kata sandi akun Anda.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="password">Password Baru</Label>
              <Input 
                id="password" 
                type="password" 
                value={passData.password}
                onChange={(e) => setPassData({...passData, password: e.target.value})}
                disabled={isLoading}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="confirm">Konfirmasi Password</Label>
              <Input 
                id="confirm" 
                type="password" 
                value={passData.confirmPassword}
                onChange={(e) => setPassData({...passData, confirmPassword: e.target.value})}
                disabled={isLoading}
              />
            </div>
          </CardContent>
          <Separator />
          <CardFooter className="pt-6">
            <Button 
                type="submit" 
                form="profile-form" 
                className="w-full" 
                disabled={isLoading}
            >
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Simpan Perubahan
            </Button>
          </CardFooter>
        </Card>

      </div>
    </div>
  )
}