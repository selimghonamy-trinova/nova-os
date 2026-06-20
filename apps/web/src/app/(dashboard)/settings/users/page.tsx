"use client";

import * as React from "react";
import { UserPlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

/* ---------- mock data ---------- */

interface TeamUser {
  id: string;
  email: string;
  role: string;
  joined: string;
}

const initialUsers: TeamUser[] = [
  { id: "1", email: "owner@azalee.com", role: "owner", joined: "Jan 15, 2025" },
  {
    id: "2",
    email: "ops@azalee.com",
    role: "operations",
    joined: "Feb 3, 2025",
  },
  {
    id: "3",
    email: "finance@azalee.com",
    role: "finance",
    joined: "Mar 10, 2025",
  },
  {
    id: "4",
    email: "intern@azalee.com",
    role: "viewer",
    joined: "May 22, 2025",
  },
];

const roleLabels: Record<string, string> = {
  owner: "Owner",
  operations: "Operations",
  finance: "Finance",
  viewer: "Viewer",
};

/* ---------- page ---------- */

export default function SettingsUsersPage() {
  const [users, setUsers] = React.useState<TeamUser[]>(initialUsers);
  const [inviteEmail, setInviteEmail] = React.useState("");
  const [inviteRole, setInviteRole] = React.useState("operations");

  function handleInvite() {
    if (!inviteEmail.trim()) return;
    setUsers((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        email: inviteEmail.trim(),
        role: inviteRole,
        joined: "Just now",
      },
    ]);
    setInviteEmail("");
    setInviteRole("operations");
  }

  function handleRemove(id: string) {
    setUsers((prev) => prev.filter((u) => u.id !== id));
  }

  function handleRoleChange(id: string, role: string) {
    setUsers((prev) =>
      prev.map((u) => (u.id === id ? { ...u, role } : u))
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Team Members</h1>
        <p className="text-muted-foreground text-sm">
          Invite new members and manage roles.
        </p>
      </div>

      {/* Invite form */}
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle className="text-base">Invite a Team Member</CardTitle>
          <CardDescription>
            They&apos;ll receive an email with a link to join.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              placeholder="email@example.com"
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className="flex-1"
              onKeyDown={(e) => {
                if (e.key === "Enter") handleInvite();
              }}
            />
            <Select value={inviteRole} onValueChange={setInviteRole}>
              <SelectTrigger className="w-full sm:w-[150px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="operations">Operations</SelectItem>
                <SelectItem value="finance">Finance</SelectItem>
                <SelectItem value="viewer">Viewer</SelectItem>
              </SelectContent>
            </Select>
            <Button
              onClick={handleInvite}
              disabled={!inviteEmail.trim()}
              className="gap-2"
            >
              <UserPlus className="h-4 w-4" />
              Send Invite
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Users table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Current Members</CardTitle>
          <CardDescription>
            {users.length} member{users.length !== 1 && "s"} in your
            organization.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead className="w-[60px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">{user.email}</TableCell>
                    <TableCell>
                      {user.role === "owner" ? (
                        <Badge variant="default">Owner</Badge>
                      ) : (
                        <Select
                          value={user.role}
                          onValueChange={(v) => handleRoleChange(user.id, v)}
                        >
                          <SelectTrigger className="h-8 w-[130px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="operations">
                              Operations
                            </SelectItem>
                            <SelectItem value="finance">Finance</SelectItem>
                            <SelectItem value="viewer">Viewer</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {user.joined}
                    </TableCell>
                    <TableCell>
                      {user.role !== "owner" && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => handleRemove(user.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
