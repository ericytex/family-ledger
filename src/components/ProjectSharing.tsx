import { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Share2, UserPlus, X, Users, MessageSquare, Search } from "lucide-react";
import { shareProject, getProjectShares, removeProjectShare, ProjectShare, Project, getAllUserProfiles, UserProfile } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { ProjectComments } from "@/components/ProjectComments";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

interface ProjectSharingProps {
  project: Project;
  onShareAdded?: () => void;
}

export function ProjectSharing({ project, onShareAdded }: ProjectSharingProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [handle, setHandle] = useState("");
  const [permission, setPermission] = useState<"view" | "edit">("view");
  const [isSharing, setIsSharing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showUserList, setShowUserList] = useState(false);

  const { data: shares = [], isLoading } = useQuery({
    queryKey: ["projectShares", project.id],
    queryFn: () => getProjectShares(project.id),
  });

  const { data: allUsers = [], isLoading: isLoadingUsers } = useQuery({
    queryKey: ["allUserProfiles"],
    queryFn: getAllUserProfiles,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  // Filter users based on search query and exclude already shared users
  const availableUsers = useMemo(() => {
    const sharedUserIds = new Set(shares.map(s => s.shared_with_id));
    return allUsers
      .filter(user => {
        const matchesSearch = 
          user.handle.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (user.display_name?.toLowerCase().includes(searchQuery.toLowerCase()) || false);
        const notAlreadyShared = !sharedUserIds.has(user.id);
        return matchesSearch && notAlreadyShared;
      })
      .slice(0, 10); // Limit to 10 results for performance
  }, [allUsers, searchQuery, shares]);

  const handleShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handle.trim()) return;

    setIsSharing(true);
    try {
      await shareProject(project.id, handle.trim(), permission);
      toast({
        title: "Project shared",
        description: `Project shared with @${handle}`,
      });
      setHandle("");
      setSearchQuery("");
      setShowUserList(false);
      queryClient.invalidateQueries({ queryKey: ["projectShares", project.id] });
      onShareAdded?.();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to share project",
        variant: "destructive",
      });
    } finally {
      setIsSharing(false);
    }
  };

  const handleRemoveShare = async (shareId: string) => {
    if (!confirm("Remove this user's access to the project?")) return;

    try {
      await removeProjectShare(shareId);
      toast({
        title: "Access removed",
        description: "User's access has been removed.",
      });
      queryClient.invalidateQueries({ queryKey: ["projectShares", project.id] });
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to remove access",
        variant: "destructive",
      });
    }
  };

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex items-center gap-2 mb-4">
        <Share2 className="h-5 w-5 text-primary" />
        <h3 className="text-base sm:text-lg font-semibold text-foreground">Share Project</h3>
      </div>

      <Tabs defaultValue="sharing" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="sharing" className="text-sm">
            <Share2 className="h-4 w-4 mr-2" />
            Sharing
          </TabsTrigger>
          <TabsTrigger value="comments" className="text-sm">
            <MessageSquare className="h-4 w-4 mr-2" />
            Comments
          </TabsTrigger>
        </TabsList>

        <TabsContent value="sharing" className="mt-4 space-y-4">
          <form onSubmit={handleShare} className="space-y-3">
            <div>
              <Label htmlFor="share-handle" className="text-sm font-medium text-foreground mb-1.5 block">
                Select User to Share With
              </Label>
              <div className="relative">
                <div className="flex gap-2">
                  <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="share-handle"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setShowUserList(true);
                        if (e.target.value === "") {
                          setHandle("");
                        }
                      }}
                      onFocus={() => setShowUserList(true)}
                      placeholder="Search by handle or name..."
                      className="h-10 sm:h-11 pl-9"
                    />
                    {handle && (
                      <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                        <Badge variant="secondary" className="text-xs font-mono">
                          @{handle}
                        </Badge>
                      </div>
                    )}
                  </div>
                  <Select value={permission} onValueChange={(v) => setPermission(v as "view" | "edit")}>
                    <SelectTrigger className="w-24 h-10 sm:h-11">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="view">View</SelectItem>
                      <SelectItem value="edit">Edit</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button type="submit" disabled={isSharing || !handle.trim()} className="h-10 sm:h-11">
                    <UserPlus className="h-4 w-4 mr-2" />
                    Share
                  </Button>
                </div>
                
                {/* User List Dropdown */}
                {showUserList && (searchQuery.length > 0 || availableUsers.length > 0) && (
                  <div className="absolute z-50 w-full mt-1 bg-card border border-border rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    {isLoadingUsers ? (
                      <div className="p-3 text-sm text-muted-foreground">Loading users...</div>
                    ) : availableUsers.length > 0 ? (
                      <div className="p-1">
                        {availableUsers.map((user) => (
                          <button
                            key={user.id}
                            type="button"
                            onClick={() => {
                              setHandle(user.handle);
                              setSearchQuery(user.display_name || user.handle);
                              setShowUserList(false);
                            }}
                            className={cn(
                              "w-full text-left px-3 py-2 rounded-md hover:bg-muted transition-colors",
                              handle === user.handle && "bg-muted"
                            )}
                          >
                            <div className="flex items-center gap-2">
                              <div className="flex-1 min-w-0">
                                <div className="font-semibold text-sm text-foreground truncate">
                                  {user.display_name || user.handle}
                                </div>
                                <div className="text-xs text-muted-foreground font-mono">
                                  @{user.handle}
                                </div>
                              </div>
                              {handle === user.handle && (
                                <div className="text-primary">
                                  <X className="h-4 w-4" />
                                </div>
                              )}
                            </div>
                          </button>
                        ))}
                      </div>
                    ) : searchQuery.length > 0 ? (
                      <div className="p-3 text-sm text-muted-foreground">
                        No users found matching "{searchQuery}". You can still type a handle manually.
                      </div>
                    ) : null}
                    
                    {searchQuery.length > 0 && availableUsers.length === 0 && (
                      <div className="p-2 border-t border-border">
                        <button
                          type="button"
                          onClick={() => {
                            const cleanHandle = searchQuery.toLowerCase().replace(/[^a-z0-9_]/g, "");
                            if (cleanHandle.length >= 3 && cleanHandle.length <= 20) {
                              setHandle(cleanHandle);
                              setShowUserList(false);
                            }
                          }}
                          className="w-full text-left px-3 py-2 rounded-md hover:bg-muted transition-colors text-sm"
                        >
                          <div className="flex items-center gap-2">
                            <UserPlus className="h-4 w-4 text-muted-foreground" />
                            <span className="font-mono">Use "@{searchQuery.toLowerCase().replace(/[^a-z0-9_]/g, "")}"</span>
                          </div>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {allUsers.length > 0 
                  ? `Search from ${allUsers.length} available users, or type a handle manually.`
                  : "Enter the unique handle of the user you want to share with. They will see all budgets and transactions in this project."}
              </p>
            </div>
          </form>
          
          {/* Click outside to close dropdown */}
          {showUserList && (
            <div 
              className="fixed inset-0 z-40" 
              onClick={() => setShowUserList(false)}
            />
          )}

          {isLoading ? (
            <p className="text-muted-foreground text-sm">Loading...</p>
          ) : shares.length > 0 ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2 mb-2">
                <Users className="h-4 w-4 text-muted-foreground" />
                <h4 className="text-sm font-medium text-foreground">Shared With</h4>
              </div>
              {shares.map((share) => (
                <div
                  key={share.id}
                  className="flex items-center justify-between p-2 bg-muted/50 rounded-lg"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm">@{share.shared_with_profile?.handle || "unknown"}</span>
                    <Badge variant="secondary" className="text-xs">
                      {share.permission}
                    </Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemoveShare(share.id)}
                    className="h-8 w-8 text-danger/60 hover:text-danger"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">No users have access to this project yet.</p>
          )}
        </TabsContent>

        <TabsContent value="comments" className="mt-4">
          <ProjectComments project={project} />
        </TabsContent>
      </Tabs>
    </Card>
  );
}

