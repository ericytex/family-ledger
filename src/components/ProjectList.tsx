import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getOwnProjects, getSharedProjects, Project, deleteProject, getProjectBudgets, getProjectTransactions } from "@/lib/supabase";
import { FolderOpen, Edit, Trash2, Users, Calendar } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface ProjectListProps {
  onProjectDeleted: () => void;
  onEditProject: (project: Project) => void;
  selectedProjectId?: string | null;
  onSelectProject?: (projectId: string | null) => void;
}

export function ProjectList({ onProjectDeleted, onEditProject, selectedProjectId, onSelectProject }: ProjectListProps) {
  const { toast } = useToast();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const { data: ownProjects = [], isLoading: ownLoading } = useQuery({
    queryKey: ["ownProjects"],
    queryFn: getOwnProjects,
  });

  const { data: sharedProjects = [], isLoading: sharedLoading } = useQuery({
    queryKey: ["sharedProjects"],
    queryFn: getSharedProjects,
  });

  const handleDelete = async (project: Project) => {
    if (!confirm(`Delete project "${project.name}"? This will also delete all budgets and transactions in this project.`)) {
      return;
    }

    setDeletingId(project.id);
    try {
      await deleteProject(project.id);
      toast({
        title: "Project deleted",
        description: "Project and all its data have been deleted.",
      });
      onProjectDeleted();
      if (selectedProjectId === project.id) {
        onSelectProject?.(null);
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to delete project",
        variant: "destructive",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const isLoading = ownLoading || sharedLoading;

  if (isLoading) {
    return (
      <Card className="p-4 sm:p-6">
        <p className="text-muted-foreground">Loading projects...</p>
      </Card>
    );
  }

  const allProjects = [...ownProjects, ...sharedProjects];
  const hasProjects = allProjects.length > 0;

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base sm:text-lg font-semibold text-foreground">Projects</h2>
        {onSelectProject && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => onSelectProject(null)}
            className={selectedProjectId === null ? "bg-primary/10" : ""}
          >
            All
          </Button>
        )}
      </div>

      {!hasProjects ? (
        <Alert>
          <AlertDescription>
            No projects yet. Create a project to organize your budgets and transactions.
          </AlertDescription>
        </Alert>
      ) : (
        <div className="space-y-3">
          {ownProjects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              isOwn={true}
              isSelected={selectedProjectId === project.id}
              onEdit={() => onEditProject(project)}
              onDelete={() => handleDelete(project)}
              onSelect={() => onSelectProject?.(project.id)}
              isDeleting={deletingId === project.id}
            />
          ))}
          {sharedProjects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              isOwn={false}
              isSelected={selectedProjectId === project.id}
              onSelect={() => onSelectProject?.(project.id)}
            />
          ))}
        </div>
      )}
    </Card>
  );
}

interface ProjectCardProps {
  project: Project;
  isOwn: boolean;
  isSelected?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
  onSelect?: () => void;
  isDeleting?: boolean;
}

function ProjectCard({ project, isOwn, isSelected, onEdit, onDelete, onSelect, isDeleting }: ProjectCardProps) {
  const { data: budgets = [] } = useQuery({
    queryKey: ["projectBudgets", project.id],
    queryFn: () => getProjectBudgets(project.id),
    enabled: !!project.id,
  });

  const { data: transactions = [] } = useQuery({
    queryKey: ["projectTransactions", project.id],
    queryFn: () => getProjectTransactions(project.id),
    enabled: !!project.id,
  });

  return (
    <div
      className={`p-3 border rounded-lg cursor-pointer transition-colors ${
        isSelected ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
      }`}
      onClick={onSelect}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <FolderOpen className="h-4 w-4 text-primary flex-shrink-0" />
            <h3 className="font-medium text-foreground truncate">{project.name}</h3>
            {!isOwn && (
              <Badge variant="secondary" className="text-xs">
                <Users className="h-3 w-3 mr-1" />
                Shared
              </Badge>
            )}
          </div>
          {project.description && (
            <p className="text-sm text-muted-foreground line-clamp-2 mb-2">{project.description}</p>
          )}
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              {budgets.length} budget{budgets.length !== 1 ? "s" : ""}
            </span>
            <span className="flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              {transactions.length} transaction{transactions.length !== 1 ? "s" : ""}
            </span>
          </div>
        </div>
        {isOwn && (
          <div className="flex items-center gap-1 ml-2" onClick={(e) => e.stopPropagation()}>
            {onEdit && (
              <Button variant="ghost" size="icon" onClick={onEdit} className="h-8 w-8">
                <Edit className="h-4 w-4" />
              </Button>
            )}
            {onDelete && (
              <Button
                variant="ghost"
                size="icon"
                onClick={onDelete}
                disabled={isDeleting}
                className="h-8 w-8 text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

