import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { User, Save, Copy, Check } from "lucide-react";
import { getCurrentUserProfile, updateUserProfile, UserProfile } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useQueryClient } from "@tanstack/react-query";

export function UserProfileCard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [displayName, setDisplayName] = useState("");
  const [handle, setHandle] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [copied, setCopied] = useState(false);

  const { data: profile } = useQuery({
    queryKey: ["userProfile"],
    queryFn: getCurrentUserProfile,
  });

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.display_name || "");
      setHandle(profile.handle);
    }
  }, [profile]);

  const handleSave = async () => {
    try {
      await updateUserProfile({ display_name: displayName });
      queryClient.invalidateQueries({ queryKey: ["userProfile"] });
      setIsEditing(false);
      toast({
        title: "Profile updated",
        description: "Your profile has been updated successfully.",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update profile",
        variant: "destructive",
      });
    }
  };

  const handleCopyHandle = () => {
    navigator.clipboard.writeText(handle);
    setCopied(true);
    toast({
      title: "Handle copied",
      description: "Your handle has been copied to clipboard.",
    });
    setTimeout(() => setCopied(false), 2000);
  };

  if (!profile) {
    return (
      <Card className="p-3 sm:p-4">
        <p className="text-xs sm:text-sm text-muted-foreground">Loading profile...</p>
      </Card>
    );
  }

  return (
    <Card className="p-3 sm:p-4">
      <div className="flex items-center gap-2 mb-3">
        <div className="rounded-full bg-primary/10 p-1.5">
          <User className="h-4 w-4 text-primary" />
        </div>
        <h2 className="text-sm sm:text-base font-semibold text-foreground">Your Profile</h2>
      </div>

      <div className="space-y-4">
        <div>
          <Label htmlFor="handle" className="text-sm font-medium text-foreground mb-1.5 block">
            Unique Handle
          </Label>
          <div className="flex gap-2">
            <Input
              id="handle"
              value={handle}
              disabled
              className="h-10 sm:h-11 font-mono"
            />
            <Button
              variant="outline"
              size="icon"
              onClick={handleCopyHandle}
              className="h-10 sm:h-11"
            >
              {copied ? (
                <Check className="h-4 w-4 text-success" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Share this handle with others to invite them to view your budgets
          </p>
        </div>

        <div>
          <Label htmlFor="display_name" className="text-sm font-medium text-foreground mb-1.5 block">
            Display Name
          </Label>
          {isEditing ? (
            <div className="flex gap-2">
              <Input
                id="display_name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
                className="h-10 sm:h-11"
                maxLength={50}
              />
              <Button onClick={handleSave} className="h-10 sm:h-11">
                <Save className="h-4 w-4 mr-2" />
                Save
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setIsEditing(false);
                  setDisplayName(profile.display_name || "");
                }}
                className="h-10 sm:h-11"
              >
                Cancel
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Input
                id="display_name"
                value={displayName || "Not set"}
                disabled
                className="h-10 sm:h-11"
              />
              <Button
                variant="outline"
                onClick={() => setIsEditing(true)}
                className="h-10 sm:h-11"
              >
                Edit
              </Button>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

