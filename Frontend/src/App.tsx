import { useEffect } from "react"
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom"
import useAuthStore from "@/stores/authStore"
import { AppSidebar } from "@/components/app-sidebar"
import LoginPage from "@/pages/login" // Pastikan path ini sesuai lokasi file Login Anda
import ProfilePage from "@/pages/profile"
import { 
  SidebarProvider, 
  SidebarInset, 
  SidebarTrigger 
} from "@/components/ui/sidebar"
import { Separator } from "@/components/ui/separator"
import { 
  Breadcrumb, 
  BreadcrumbItem, 
  BreadcrumbLink, 
  BreadcrumbList, 
  BreadcrumbPage, 
  BreadcrumbSeparator 
} from "@/components/ui/breadcrumb"
import { Loader2 } from "lucide-react"

/**
 * COMPONENT: PROTECTED LAYOUT
 * Membungkus halaman yang butuh login dengan Sidebar Shadcn
 */
const ProtectedLayout = () => {
  const { isAuthenticated, user, isLoading } = useAuthStore()
  const location = useLocation()

  // 1. Jika tidak ada token (isAuthenticated false) dan tidak sedang loading -> Tendang ke Login
  if (!isAuthenticated && !isLoading) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // 2. Tampilkan Loading Spinner saat sedang fetch user profile (Hydration)
  // Agar user tidak melihat "blank page" atau flash content saat refresh
  if (isAuthenticated && !user) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-2 text-sm text-muted-foreground">Loading MRP System...</span>
      </div>
    )
  }

  // 3. Render Layout Utama (Sidebar + Content)
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        {/* HEADER: Breadcrumbs & Trigger */}
        <header className="flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-[[data-collapsible=icon]]/sidebar-wrapper:h-12">
          <div className="flex items-center gap-2 px-4">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-2 h-4" />
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem className="hidden md:block">
                  <BreadcrumbLink href="#">MRP System</BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator className="hidden md:block" />
                <BreadcrumbItem>
                  <BreadcrumbPage>Dashboard</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>
        </header>
        
        {/* MAIN CONTENT AREA */}
        <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
           {/* Outlet adalah tempat render child route (Dashboard, Inventory, dll) */}
           <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

/**
 * COMPONENT: PUBLIC LAYOUT
 * Mencegah user yang sudah login masuk kembali ke halaman Login
 */
const PublicRoute = () => {
  const { isAuthenticated } = useAuthStore()
  
  if (isAuthenticated) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}

/**
 * MAIN APP COMPONENT
 */
function App() {
  const { fetchMe, isAuthenticated } = useAuthStore()

  // HYDRATION: Cek profile user saat aplikasi pertama kali dimuat
  useEffect(() => {
    // Hanya fetch jika kita punya token di localStorage (ditandai dengan isAuthenticated=true awal)
    if (isAuthenticated) {
      fetchMe()
    }
  }, [fetchMe, isAuthenticated])

  return (
    <BrowserRouter>
      <Routes>
        
        {/* --- PUBLIC ROUTES (Login) --- */}
        <Route element={<PublicRoute />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>

        {/* --- PROTECTED ROUTES (Sidebar + Dashboard) --- */}
        <Route element={<ProtectedLayout />}>
          
          {/* Dashboard Home */}
          <Route path="/" element={
            <div className="grid auto-rows-min gap-4 md:grid-cols-3">
              <div className="aspect-video rounded-xl bg-muted/50 p-6">
                <h3 className="font-semibold">Production Status</h3>
                <p>On Track</p>
              </div>
              <div className="aspect-video rounded-xl bg-muted/50 p-6">
                 <h3 className="font-semibold">Inventory Value</h3>
                 <p>IDR 2.4B</p>
              </div>
              <div className="aspect-video rounded-xl bg-muted/50" />
            </div>
          } />

          {/* Contoh Route Inventory */}
          <Route path="/inventory/stock-opname" element={
            <div className="min-h-[100vh] flex-1 rounded-xl bg-muted/50 md:min-h-min p-6">
               <h1 className="text-2xl font-bold">Stock Opname</h1>
               <p>Halaman ini hanya bisa diakses user dengan permission 'inventory-stock-opname'</p>
            </div>
          } />

           {/* Contoh Route User Management */}
           <Route path="/users" element={
            <div className="min-h-[100vh] flex-1 rounded-xl bg-muted/50 md:min-h-min p-6">
               <h1 className="text-2xl font-bold">User Management</h1>
            </div>
          } />
          <Route path="/me" element={<ProfilePage />} />

        </Route>

        {/* --- 404 NOT FOUND --- */}
        <Route path="*" element={<Navigate to="/" replace />} />
        
      </Routes>
    </BrowserRouter>
  )
}

export default App