import { useState } from "react";
import { Database, Wallet, Calendar, FolderOpen, LogOut, Home, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { UserProfileCard } from "@/components/UserProfile";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown } from "lucide-react";

interface AppSidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

const MenuContent = ({ activeTab, onTabChange, isCollapsed, onItemClick }: {
  activeTab: string;
  onTabChange: (tab: string) => void;
  isCollapsed: boolean;
  onItemClick?: () => void;
}) => {
  const menuItems = [
    {
      id: "home",
      label: "Home",
      icon: Home,
      description: "Dashboard overview",
    },
    {
      id: "transactions",
      label: "Transactions",
      icon: Wallet,
      description: "View and manage transactions",
    },
    {
      id: "budgets",
      label: "Budgets",
      icon: Calendar,
      description: "Create and track budgets",
    },
    {
      id: "projects",
      label: "Projects",
      icon: FolderOpen,
      description: "Manage projects",
    },
  ];

  return (
    <>
      {menuItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        
        return (
          <Button
            key={item.id}
            variant={isActive ? "secondary" : "ghost"}
            className={cn(
              "w-full justify-start h-auto py-3 px-3",
              isActive && "bg-primary/10 text-primary font-medium",
              isCollapsed && "justify-center px-2"
            )}
            onClick={() => {
              onTabChange(item.id);
              onItemClick?.();
            }}
            title={isCollapsed ? item.label : undefined}
          >
            <Icon className={cn(
              "h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0",
              isCollapsed ? "mr-0" : "mr-3"
            )} />
            {!isCollapsed && (
              <div className="flex-1 text-left min-w-0">
                <div className="text-sm font-medium truncate">{item.label}</div>
                <div className="text-xs text-muted-foreground truncate hidden sm:block">
                  {item.description}
                </div>
              </div>
            )}
          </Button>
        );
      })}
    </>
  );
};

export function AppSidebar({ activeTab, onTabChange, mobileOpen: mobileOpenProp, setMobileOpen: setMobileOpenProp }: AppSidebarProps) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [internalMobileOpen, setInternalMobileOpen] = useState(false);
  
  const mobileOpen = mobileOpenProp ?? internalMobileOpen;
  const setMobileOpen = setMobileOpenProp ?? setInternalMobileOpen;

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      toast({
        title: "Logged out",
        description: "You have been logged out successfully.",
      });
      navigate("/login");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to log out.",
        variant: "destructive",
      });
    }
  };

  return (
    <>
      {/* Mobile Sidebar */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 p-0">
          <div className="flex h-full flex-col">
            <div className="flex h-14 sm:h-16 items-center border-b border-border px-4">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <Database className="h-5 w-5 sm:h-6 sm:w-6 text-primary flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <h1 className="text-sm sm:text-base font-bold text-foreground truncate">
                    Budget Tracker
                  </h1>
                  <p className="text-xs text-muted-foreground hidden sm:block">Cloud Enabled</p>
                </div>
              </div>
            </div>
            <nav className="flex-1 overflow-y-auto p-2 space-y-1">
              <MenuContent 
                activeTab={activeTab} 
                onTabChange={onTabChange} 
                isCollapsed={false}
                onItemClick={() => setMobileOpen(false)}
              />
            </nav>
            <div className="border-t border-border p-2">
              <SidebarSettings />
            </div>
            <div className="border-t border-border p-2">
              <Button
                variant="ghost"
                className="w-full justify-start h-auto py-3 px-3 text-danger hover:text-danger hover:bg-danger/10"
                onClick={handleLogout}
              >
                <LogOut className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0 mr-3" />
                <span className="text-sm font-medium">Logout</span>
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex fixed left-0 top-0 z-40 h-screen border-r border-border bg-card transition-all duration-300 safe-top safe-bottom",
          isCollapsed ? "w-16" : "w-64"
        )}
      >
        <div className="flex h-full flex-col">
          {/* Header */}
          <div className="flex h-14 sm:h-16 items-center border-b border-border px-4">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <Database className="h-5 w-5 sm:h-6 sm:w-6 text-primary flex-shrink-0" />
              {!isCollapsed && (
                <div className="flex-1 min-w-0">
                  <h1 className="text-sm sm:text-base font-bold text-foreground truncate">
                    Budget Tracker
                  </h1>
                  <p className="text-xs text-muted-foreground hidden sm:block">Cloud Enabled</p>
                </div>
              )}
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="h-8 w-8 flex-shrink-0"
            >
              <Database className={cn(
                "h-4 w-4 transition-transform",
                isCollapsed && "rotate-180"
              )} />
            </Button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto p-2 space-y-1">
            <MenuContent 
              activeTab={activeTab} 
              onTabChange={onTabChange} 
              isCollapsed={isCollapsed}
            />
          </nav>

        {/* Settings Section */}
        {!isCollapsed && (
          <div className="border-t border-border p-2">
            <SidebarSettings />
          </div>
        )}

        {/* Footer */}
        <div className="border-t border-border p-2 space-y-1">
          <Button
            variant="ghost"
            className={cn(
              "w-full justify-start h-auto py-3 px-3 text-danger hover:text-danger hover:bg-danger/10",
              isCollapsed && "justify-center px-2"
            )}
            onClick={handleLogout}
            title={isCollapsed ? "Logout" : undefined}
          >
            <LogOut className={cn(
              "h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0",
              isCollapsed ? "mr-0" : "mr-3"
            )} />
            {!isCollapsed && (
              <span className="text-sm font-medium">Logout</span>
            )}
          </Button>
        </div>
      </div>
    </aside>
    </>
  );
}

// Settings Section Component
function SidebarSettings() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger asChild>
        <Button
          variant="ghost"
          className="w-full justify-start h-auto py-3 px-3"
        >
          <Settings className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0 mr-3" />
          <span className="text-sm font-medium flex-1 text-left">Settings</span>
          <ChevronDown
            className={cn(
              "h-4 w-4 text-muted-foreground transition-transform duration-200",
              isOpen && "transform rotate-180"
            )}
          />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-2">
        <div className="px-3 pb-2">
          <UserProfileCard />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

