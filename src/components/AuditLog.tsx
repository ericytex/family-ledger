import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { History, User } from "lucide-react";
import { getAuditLogs, AuditLog } from "@/lib/supabase";
// Simple date formatter (avoiding date-fns dependency)
const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const month = months[date.getMonth()];
  const day = date.getDate();
  const year = date.getFullYear();
  const hours = date.getHours() % 12 || 12;
  const minutes = date.getMinutes().toString().padStart(2, "0");
  const ampm = date.getHours() >= 12 ? "PM" : "AM";
  return `${month} ${day}, ${year} at ${hours}:${minutes} ${ampm}`;
};

interface AuditLogProps {
  entityType: "transaction" | "budget" | "project";
  entityId: string;
}

export function AuditLog({ entityType, entityId }: AuditLogProps) {
  const { data: logs = [], isLoading } = useQuery({
    queryKey: ["auditLogs", entityType, entityId],
    queryFn: () => getAuditLogs(entityType, entityId),
  });

  if (isLoading) {
    return (
      <Card className="p-4">
        <p className="text-sm text-muted-foreground">Loading change history...</p>
      </Card>
    );
  }

  if (logs.length === 0) {
    return (
      <Card className="p-4">
        <div className="flex items-center gap-2 mb-2">
          <History className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold">Change History</h3>
        </div>
        <p className="text-xs text-muted-foreground">No changes recorded yet.</p>
      </Card>
    );
  }

  const getActionColor = (action: string) => {
    switch (action) {
      case "create":
        return "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400";
      case "update":
        return "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400";
      case "delete":
        return "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";
      default:
        return "bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400";
    }
  };

  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 mb-4">
        <History className="h-4 w-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold">Change History</h3>
        <Badge variant="secondary" className="ml-auto text-xs">
          {logs.length}
        </Badge>
      </div>
      <div className="space-y-3 max-h-96 overflow-y-auto">
        {logs.map((log) => (
          <div
            key={log.id}
            className="border-l-2 border-muted pl-3 py-2 space-y-1"
          >
            <div className="flex items-center gap-2 flex-wrap">
              <Badge className={cn("text-xs", getActionColor(log.action))}>
                {log.action.toUpperCase()}
              </Badge>
              {log.user_profile && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <User className="h-3 w-3" />
                  <span>{log.user_profile.display_name || log.user_profile.handle || "Unknown"}</span>
                </div>
              )}
              <span className="text-xs text-muted-foreground">
                {log.created_at && formatDate(log.created_at)}
              </span>
            </div>
            {log.notes && (
              <p className="text-sm text-foreground">{log.notes}</p>
            )}
            {log.field_name && (
              <div className="text-xs text-muted-foreground space-y-0.5">
                <div>
                  <span className="font-medium">{log.field_name}:</span>
                  {log.old_value && (
                    <span className="line-through text-red-600 dark:text-red-400 ml-1">
                      {log.old_value}
                    </span>
                  )}
                  {log.new_value && (
                    <span className="text-green-600 dark:text-green-400 ml-1">
                      → {log.new_value}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}

