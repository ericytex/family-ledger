import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FolderPlus, Save, X } from "lucide-react";
import { addProject, updateProject, Project } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";

const projectSchema = z.object({
  name: z.string().min(1, "Project name is required").max(100, "Name must be less than 100 characters"),
  description: z.string().max(500, "Description must be less than 500 characters").optional(),
});

interface ProjectFormProps {
  onProjectAdded: () => void;
  editingProject?: Project | null;
  onCancel?: () => void;
}

export function ProjectForm({ onProjectAdded, editingProject, onCancel }: ProjectFormProps) {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (editingProject) {
      setName(editingProject.name);
      setDescription(editingProject.description || "");
    } else {
      setName("");
      setDescription("");
    }
  }, [editingProject]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const validated = projectSchema.parse({ name, description });

      if (editingProject) {
        await updateProject(editingProject.id, {
          name: validated.name,
          description: validated.description || null,
        });
        toast({
          title: "Project updated",
          description: "Project has been updated successfully.",
        });
      } else {
        await addProject({
          name: validated.name,
          description: validated.description || null,
        });
        toast({
          title: "Project created",
          description: "New project has been created successfully.",
        });
      }

      setName("");
      setDescription("");
      onProjectAdded();
      onCancel?.();
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        toast({
          title: "Validation error",
          description: error.errors[0].message,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error",
          description: error.message || "Failed to save project. Please try again.",
          variant: "destructive",
        });
        console.error("Project save error:", error);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex items-center gap-2 mb-4">
        <FolderPlus className="h-5 w-5 text-primary" />
        <h3 className="text-base sm:text-lg font-semibold text-foreground">
          {editingProject ? "Edit Project" : "Create Project"}
        </h3>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="project-name" className="text-sm font-medium text-foreground mb-1.5 block">
            Project Name *
          </Label>
          <Input
            id="project-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Family Budget 2024"
            className="h-10 sm:h-11"
            required
            maxLength={100}
          />
        </div>

        <div>
          <Label htmlFor="project-description" className="text-sm font-medium text-foreground mb-1.5 block">
            Description
          </Label>
          <Textarea
            id="project-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional description for this project"
            className="min-h-[80px] resize-none"
            maxLength={500}
          />
          <p className="text-xs text-muted-foreground mt-1">
            {description.length}/500 characters
          </p>
        </div>

        <div className="flex gap-2">
          <Button type="submit" disabled={isSubmitting} className="flex-1 h-10 sm:h-11">
            <Save className="h-4 w-4 mr-2" />
            {editingProject ? "Update Project" : "Create Project"}
          </Button>
          {editingProject && onCancel && (
            <Button type="button" variant="outline" onClick={onCancel} className="h-10 sm:h-11">
              <X className="h-4 w-4 mr-2" />
              Cancel
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}

