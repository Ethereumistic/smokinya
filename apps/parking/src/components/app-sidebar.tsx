"use client"

import * as React from "react"
import { BarChart3, Building2, CalendarRange, Camera, FileSliders, Gauge, Video } from "lucide-react"

import { NavMain } from "#/components/nav-main.tsx"
import { NavProjects } from "#/components/nav-projects.tsx"
import { NavUser } from "#/components/nav-user.tsx"
import { TeamSwitcher } from "#/components/team-switcher.tsx"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "#/components/ui/sidebar.tsx"

const data = {
  teams: [
    {
      name: "Parking Smokinya",
      logo: Building2,
      plan: "Admin",
    },
  ],
  navMain: [
    {
      title: "Operations",
      url: "/admin",
      icon: Gauge,
      items: [
        {
          title: "Dashboard",
          url: "/admin",
        },
        {
          title: "Pricing",
          url: "/admin/pricing",
        },
        {
          title: "VIP calendar",
          url: "/admin/vip",
        },
      ],
    },
    {
      title: "Monitoring",
      url: "/admin/cctv",
      icon: Camera,
      items: [
        {
          title: "CCTV",
          url: "/admin/cctv",
        },
      ],
    },
  ],
  projects: [
    {
      name: "Pricing config",
      url: "/admin/pricing",
      icon: FileSliders,
    },
    {
      name: "CCTV",
      url: "/admin/cctv",
      icon: BarChart3,
    },
    {
      name: "VIP calendar",
      url: "/admin/vip",
      icon: CalendarRange,
    },
    {
      name: "Video intercom",
      url: "/video",
      icon: Video,
    },
  ],
}

export function AppSidebar({
  userEmail,
  onSignOut,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  userEmail: string
  onSignOut: () => void
}) {
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <TeamSwitcher teams={data.teams} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={data.navMain} />
        <NavProjects projects={data.projects} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={{ name: "Admin", email: userEmail, avatar: "" }} onSignOut={onSignOut} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
