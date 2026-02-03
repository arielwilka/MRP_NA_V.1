"use client"

import * as React from "react"
import {
  Command,
  SquareTerminal,
  Package,
  Factory,
  type LucideIcon
} from "lucide-react"

import { NavMain } from "@/components/nav-main"
import { NavUser } from "@/components/nav-user"
import { TeamSwitcher } from "@/components/team-switcher"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"
import useAuthStore from "@/stores/authStore"

// Interface lokal untuk membantu TypeScript
interface NavItem {
  title: string
  url: string
  icon?: LucideIcon
  isActive?: boolean
  slug?: string // Slug untuk cek permission
  items?: {
    title: string
    url: string
    slug?: string
  }[]
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  // 1. Ambil data user dan permission checker (canAccess) dari Store
  const { user, canAccess } = useAuthStore()

  // 2. Definisikan Menu Master
  const masterNavItems: NavItem[] = React.useMemo(() => [
    {
      title: "Core System",
      url: "#",
      icon: SquareTerminal,
      isActive: true,
      items: [
        {
          title: "User Management",
          url: "/users", // Disesuaikan routingnya (tanpa prefix /dashboard jika di root App.tsx tidak pakai)
          slug: "user-mgmt",
        },
        {
          title: "Role Management",
          url: "/roles",
          slug: "role-mgmt",
        },
        {
          title: "Departments",
          url: "/departments",
          slug: "department-mgmt",
        },
      ],
    },
    {
      title: "Manufacturing",
      url: "#",
      icon: Factory,
      items: [
        {
          title: "Production Orders",
          url: "/production",
          slug: "production-order",
        },
        {
          title: "Bill of Materials",
          url: "/bom",
          slug: "bom-mgmt",
        },
      ],
    },
    {
      title: "Inventory",
      url: "#",
      icon: Package,
      items: [
        {
          title: "Stock Items",
          url: "/inventory",
          slug: "inventory-mgmt",
        },
      ],
    },
  ], [])

  // 3. Filter Menu berdasarkan Permission
  const filteredNavMain = React.useMemo(() => {
    // Mapping setiap grup menu
    return masterNavItems.map((group) => {
      // Filter sub-items di dalam grup
      const visibleItems = group.items?.filter((item) => {
        // Jika tidak ada slug, anggap public (tampilkan)
        if (!item.slug) return true
        
        // Cek permission READ menggunakan fungsi dari Store
        return canAccess(item.slug, "read")
      }) || []

      // Jika grup memiliki setidaknya satu item yang visible, return grup tersebut
      if (visibleItems.length > 0) {
        return { ...group, items: visibleItems }
      }
      
      // Jika kosong, return null agar nanti difilter keluar
      return null
    }).filter((group) => group !== null) as NavItem[] // Cast hasil akhir sebagai NavItem[]
  }, [masterNavItems, canAccess])

  // Data Perusahaan (Hardcoded / Placeholder)
  const companyData = [
    {
      name: "MRP System",
      logo: Command,
      plan: "Enterprise",
    }
  ]

  // Data User untuk ditampilkan di footer sidebar
  const userData = {
    name: user?.full_name || user?.username || "Guest",
    email: user?.email || "No Email",
    avatar: "", 
  }

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <TeamSwitcher teams={companyData} />
      </SidebarHeader>
      <SidebarContent>
        {/* Render menu yang sudah difilter */}
        <NavMain items={filteredNavMain} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={userData} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}