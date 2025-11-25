import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { MessageSquare, Send, CheckCircle2, XCircle, AlertCircle, Trash2, Edit2, X } from "lucide-react";
import {
  addProjectComment,
  getProjectComments,
  updateProjectComment,
  deleteProjectComment,
  ProjectComment,
  Project,
} from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";

interface ProjectCommentsProps {
  project: Project;
  projectShareId?: string | null;
}

export function ProjectComments({ project, projectShareId }: ProjectCommentsProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [comment, setComment] = useState("");
  const [commentType, setCommentType] = useState<"comment" | "request">("comment");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  const { data: comments = [], isLoading } = useQuery({
    queryKey: ["projectComments", project.id],
    queryFn: () => getProjectComments(project.id),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;

    setIsSubmitting(true);
    try {
      await addProjectComment(project.id, comment, commentType, projectShareId);
      toast({
        title: commentType === "request" ? "Request submitted" : "Comment added",
        description: "Your message has been posted.",
      });
      setComment("");
      setCommentType("comment");
      queryClient.invalidateQueries({ queryKey: ["projectComments", project.id] });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to add comment",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateStatus = async (commentId: string, status: "open" | "resolved" | "closed") => {
    try {
      await updateProjectComment(commentId, { status });
      toast({
        title: "Status updated",
        description: `Comment marked as ${status}.`,
      });
      queryClient.invalidateQueries({ queryKey: ["projectComments", project.id] });
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to update status",
        variant: "destructive",
      });
    }
  };

  const handleEdit = (commentItem: ProjectComment) => {
    setEditingId(commentItem.id);
    setEditText(commentItem.comment);
  };

  const handleSaveEdit = async (commentId: string) => {
    if (!editText.trim()) return;

    try {
      await updateProjectComment(commentId, { comment: editText });
      toast({
        title: "Comment updated",
        description: "Your comment has been updated.",
      });
      setEditingId(null);
      setEditText("");
      queryClient.invalidateQueries({ queryKey: ["projectComments", project.id] });
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to update comment",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (commentId: string) => {
    if (!confirm("Delete this comment?")) return;

    try {
      await deleteProjectComment(commentId);
      toast({
        title: "Comment deleted",
        description: "The comment has been removed.",
      });
      queryClient.invalidateQueries({ queryKey: ["projectComments", project.id] });
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to delete comment",
        variant: "destructive",
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "resolved":
        return "bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400";
      case "closed":
        return "bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-400";
      default:
        return "bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "resolved":
        return <CheckCircle2 className="h-3 w-3" />;
      case "closed":
        return <XCircle className="h-3 w-3" />;
      default:
        return <AlertCircle className="h-3 w-3" />;
    }
  };

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex items-center gap-2 mb-4">
        <MessageSquare className="h-5 w-5 text-primary" />
        <h3 className="text-base sm:text-lg font-semibold text-foreground">Comments & Requests</h3>
      </div>

      {/* Add Comment Form */}
      <form onSubmit={handleSubmit} className="space-y-3 mb-6">
        <div>
          <Label htmlFor="comment-type" className="text-sm font-medium text-foreground mb-1.5 block">
            Type
          </Label>
          <Select value={commentType} onValueChange={(v) => setCommentType(v as "comment" | "request")}>
            <SelectTrigger className="w-full h-10 sm:h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="comment">Comment</SelectItem>
              <SelectItem value="request">Request</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="comment-text" className="text-sm font-medium text-foreground mb-1.5 block">
            {commentType === "request" ? "Request" : "Comment"}
          </Label>
          <Textarea
            id="comment-text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={commentType === "request" ? "What would you like to request?" : "Add a comment..."}
            className="min-h-[100px] resize-none"
            maxLength={1000}
          />
          <p className="text-xs text-muted-foreground mt-1">
            {comment.length}/1000 characters
          </p>
        </div>
        <Button type="submit" disabled={isSubmitting || !comment.trim()} className="w-full">
          <Send className="h-4 w-4 mr-2" />
          {isSubmitting ? "Posting..." : commentType === "request" ? "Submit Request" : "Post Comment"}
        </Button>
      </form>

      {/* Comments List */}
      {isLoading ? (
        <p className="text-muted-foreground text-sm">Loading comments...</p>
      ) : comments.length > 0 ? (
        <div className="space-y-4">
          {comments.map((commentItem) => (
            <div
              key={commentItem.id}
              className={cn(
                "p-4 rounded-lg border",
                commentItem.comment_type === "request" && "bg-blue-50/50 dark:bg-blue-950/10 border-blue-200 dark:border-blue-900",
                commentItem.comment_type === "comment" && "bg-muted/30 border-border"
              )}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2 flex-1">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-sm">
                        @{commentItem.author_profile?.handle || "unknown"}
                      </span>
                      <Badge
                        variant="outline"
                        className={cn("text-xs", getStatusColor(commentItem.status))}
                      >
                        {getStatusIcon(commentItem.status)}
                        <span className="ml-1 capitalize">{commentItem.status}</span>
                      </Badge>
                      {commentItem.comment_type === "request" && (
                        <Badge variant="secondary" className="text-xs">
                          Request
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {commentItem.created_at &&
                        formatDistanceToNow(new Date(commentItem.created_at), { addSuffix: true })}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {commentItem.status === "open" && (
                    <>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleEdit(commentItem)}
                        className="h-7 w-7"
                        title="Edit"
                      >
                        <Edit2 className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(commentItem.id)}
                        className="h-7 w-7 text-danger/60 hover:text-danger"
                        title="Delete"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </>
                  )}
                </div>
              </div>

              {editingId === commentItem.id ? (
                <div className="space-y-2">
                  <Textarea
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="min-h-[80px] resize-none"
                    maxLength={1000}
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => handleSaveEdit(commentItem.id)}
                      disabled={!editText.trim()}
                    >
                      Save
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingId(null);
                        setEditText("");
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-foreground whitespace-pre-wrap">{commentItem.comment}</p>
              )}

              {commentItem.status === "open" && commentItem.comment_type === "request" && (
                <div className="mt-3 pt-3 border-t border-border flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleUpdateStatus(commentItem.id, "resolved")}
                    className="text-xs"
                  >
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Mark Resolved
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleUpdateStatus(commentItem.id, "closed")}
                    className="text-xs"
                  >
                    <XCircle className="h-3 w-3 mr-1" />
                    Close
                  </Button>
                </div>
              )}

              {commentItem.status === "resolved" && commentItem.resolved_by_profile && (
                <p className="text-xs text-muted-foreground mt-2">
                  Resolved by @{commentItem.resolved_by_profile.handle}{" "}
                  {commentItem.resolved_at &&
                    formatDistanceToNow(new Date(commentItem.resolved_at), { addSuffix: true })}
                </p>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-muted-foreground text-sm text-center py-4">
          No comments yet. Be the first to add a comment or request!
        </p>
      )}
    </Card>
  );
}

