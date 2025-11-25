import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Share2, UserPlus, X, Users } from "lucide-react";
import { shareBudget, getBudgetShares, removeBudgetShare, BudgetShare, Budget } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";

interface BudgetSharingProps {
  budget: Budget;
  onShareAdded?: () => void;
}

export function BudgetSharing({ budget, onShareAdded }: BudgetSharingProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [handle, setHandle] = useState("");
  const [permission, setPermission] = useState<"view" | "edit">("view");
  const [isSharing, setIsSharing] = useState(false);

  const { data: shares = [], isLoading } = useQuery({
    queryKey: ["budgetShares", budget.id],
    queryFn: () => getBudgetShares(budget.id),
  });

  const handleShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handle.trim()) return;

    setIsSharing(true);
    try {
      await shareBudget(budget.id, handle.trim(), permission);
      toast({
        title: "Budget shared",
        description: `Budget shared with @${handle}`,
      });
      setHandle("");
      queryClient.invalidateQueries({ queryKey: ["budgetShares", budget.id] });
      onShareAdded?.();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to share budget",
        variant: "destructive",
      });
    } finally {
      setIsSharing(false);
    }
  };

  const handleRemoveShare = async (shareId: string) => {
    if (!confirm("Remove this user's access to the budget?")) return;

    try {
      await removeBudgetShare(shareId);
      toast({
        title: "Access removed",
        description: "User's access has been removed.",
      });
      queryClient.invalidateQueries({ queryKey: ["budgetShares", budget.id] });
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
        <h3 className="text-base sm:text-lg font-semibold text-foreground">Share Budget</h3>
      </div>

      <form onSubmit={handleShare} className="space-y-3 mb-4">
        <div>
          <Label htmlFor="share-handle" className="text-sm font-medium text-foreground mb-1.5 block">
            User Handle
          </Label>
          <div className="flex gap-2">
            <div className="flex-1">
              <Input
                id="share-handle"
                value={handle}
                onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                placeholder="@username"
                className="h-10 sm:h-11 font-mono"
                maxLength={20}
                pattern="[a-z0-9_]{3,20}"
              />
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
          <p className="text-xs text-muted-foreground mt-1">
            Enter the unique handle of the user you want to share with
          </p>
        </div>
      </form>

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
        <p className="text-muted-foreground text-sm">No users have access to this budget yet.</p>
      )}
    </Card>
  );
}

