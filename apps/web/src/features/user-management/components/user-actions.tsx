import { type Role, roleLabels, roles } from "@color-bank-hub/contracts/rbac";
import type { UserAccount } from "@color-bank-hub/contracts/user";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useUpdateUser } from "../hooks/user-mutations";

function RoleSelect({ label, value, disabled, onChange }: { label: string; value: Role | null; disabled?: boolean; onChange: (role: Role) => void }) {
  return (
    <Select value={value} disabled={disabled} onValueChange={(role) => role && onChange(role as Role)}>
      <SelectTrigger size="sm" className="w-28" aria-label={label}>
        <SelectValue>{(role: Role | null) => (role ? roleLabels[role] : "Select role")}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {roles.map((role) => (
          <SelectItem key={role} value={role}>
            {roleLabels[role]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Role of a user. Plain text where it cannot be changed here: your own role, and accounts that get it with the approval. */
export function RoleCell({ user, isSelf }: { user: UserAccount; isSelf: boolean }) {
  const update = useUpdateUser();
  const [next, setNext] = useState<Role | null>(null);

  if (isSelf || user.status === "pending") return user.role ? roleLabels[user.role] : <span className="text-muted-foreground">Set on approval</span>;

  return (
    <>
      <RoleSelect label={`Role for ${user.name}`} value={user.role} disabled={update.isPending} onChange={setNext} />
      <AlertDialog open={next !== null} onOpenChange={(open) => !open && setNext(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change role?</AlertDialogTitle>
            <AlertDialogDescription>
              {user.name} changes from {user.role ? roleLabels[user.role] : "no role"} to {next && roleLabels[next]}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={update.isPending}
              onClick={() => next && update.mutate({ id: user.id, changes: { role: next } }, { onSettled: () => setNext(null) })}
            >
              Change role
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** Role and approval in one step: an account cannot be active without a role. */
export function ApproveButton({ user }: { user: UserAccount }) {
  const update = useUpdateUser();
  const [isOpen, setIsOpen] = useState(false);
  const [role, setRole] = useState(user.role);

  return (
    <>
      <Button size="sm" onClick={() => setIsOpen(true)}>
        Approve
      </Button>
      <Dialog open={isOpen} onOpenChange={(open) => !update.isPending && setIsOpen(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve {user.name}?</DialogTitle>
            <DialogDescription>{user.email} can sign in right away with the role you choose.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5 text-xs font-medium">
            Role
            <RoleSelect label="Role" value={role} onChange={setRole} />
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={update.isPending} onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!role || update.isPending}
              onClick={() => role && update.mutate({ id: user.id, changes: { role, status: "active" } }, { onSuccess: () => setIsOpen(false) })}
            >
              {update.isPending ? "Approving…" : "Approve"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
