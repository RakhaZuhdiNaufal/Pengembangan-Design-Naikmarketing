import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { Ban, ShieldCheck, ShieldOff, UserCheck } from "lucide-react";
import { adminApi } from "@/api/admin";
import { errorMessage } from "@/api/client";
import { useListParams } from "@/hooks/useListParams";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "@/stores/toastStore";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { SearchInput } from "@/components/ui/SearchInput";
import { FilterTabs } from "@/components/ui/FilterTabs";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ROLE, USER_STATUS } from "@/lib/labels";
import { dateTime } from "@/lib/format";

const STATUS_OPTIONS = [["", "Semua"], ["active", "Aktif"], ["inactive", "Belum verifikasi"], ["suspended", "Diblokir"]];

// Aksi yang tersedia per user + teks konfirmasinya
const ACTIONS = {
  activate: {
    label: "Aktifkan",
    icon: UserCheck,
    body: { status: "active" },
    tone: "primary",
    message: (u) => `Aktifkan akun ${u.email}? Emailnya dianggap sudah diverifikasi dan user bisa langsung masuk.`,
  },
  unblock: {
    label: "Buka blokir",
    icon: UserCheck,
    // Kembali ke status sebelum diblokir
    body: (u) => ({ status: u.email_verified_at ? "active" : "inactive" }),
    tone: "primary",
    message: (u) =>
      u.email_verified_at
        ? `Buka blokir ${u.email}? User bisa masuk lagi.`
        : `Buka blokir ${u.email}? User tetap harus verifikasi email sebelum bisa masuk.`,
  },
  suspend: {
    label: "Blokir",
    icon: Ban,
    body: { status: "suspended" },
    tone: "danger",
    message: (u) => `Blokir akun ${u.email}? User langsung dikeluarkan dari semua perangkat dan tidak bisa login.`,
  },
  makeAdmin: {
    label: "Jadikan admin",
    icon: ShieldCheck,
    body: { role: "admin" },
    tone: "danger",
    message: (u) => `Jadikan ${u.email} admin? Admin punya akses penuh ke panel ini termasuk pengaturan dan transaksi.`,
  },
  makeUser: {
    label: "Cabut admin",
    icon: ShieldOff,
    body: { role: "user" },
    tone: "danger",
    message: (u) => `Cabut hak admin dari ${u.email}? Akun ini tidak bisa lagi membuka panel admin.`,
  },
};

export function UsersPage() {
  const list = useListParams();
  const me = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const [pending, setPending] = useState(null); // { user, action }

  const params = { page: list.page, per_page: list.perPage, q: list.q, status: list.status };
  const query = useQuery({
    queryKey: ["admin", "users", params],
    queryFn: () => adminApi.users(params),
    placeholderData: keepPreviousData,
  });

  const mutation = useMutation({
    mutationFn: ({ user, action }) => {
      const { body } = ACTIONS[action];
      return adminApi.updateUser(user.id, typeof body === "function" ? body(user) : body);
    },
    onSuccess: (res) => {
      toast.success(res.message || "User diperbarui.");
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      qc.invalidateQueries({ queryKey: ["admin", "stats"] });
      setPending(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const columns = useMemo(
    () => [
      {
        header: "User",
        cell: ({ row: { original: u } }) => (
          <Link to={`/users/${u.id}`} className="group block min-w-[180px]" title="Lihat detail dan kuota">
            <p className="font-medium text-text group-hover:text-accent group-hover:underline">{u.name}</p>
            <p className="text-xs text-text-dim">{u.email}</p>
          </Link>
        ),
      },
      { header: "No. HP", accessorKey: "phone", cell: (c) => <span className="text-text-mut">{c.getValue() || "-"}</span> },
      { header: "Role", accessorKey: "role", cell: (c) => <StatusBadge map={ROLE} value={c.getValue()} /> },
      { header: "Status", accessorKey: "status", cell: (c) => <StatusBadge map={USER_STATUS} value={c.getValue()} /> },
      { header: "Aktif sejak", accessorKey: "activated_at", cell: (c) => <span className="whitespace-nowrap text-text-dim">{dateTime(c.getValue())}</span> },
      { header: "Terdaftar", accessorKey: "created_at", cell: (c) => <span className="whitespace-nowrap text-text-dim">{dateTime(c.getValue())}</span> },
      {
        id: "actions",
        header: "",
        meta: { align: "right" },
        cell: ({ row: { original: u } }) => {
          if (u.id === me?.id) return <span className="text-xs text-text-dim">Akun kamu</span>;
          const actions = [
            u.status === "inactive" && "activate",
            u.status === "suspended" ? "unblock" : "suspend",
            u.role === "user" ? "makeAdmin" : "makeUser",
          ].filter(Boolean);
          return (
            <div className="flex justify-end gap-1">
              {actions.map((a) => (
                <Button
                  key={a}
                  size="sm"
                  variant="ghost"
                  icon={ACTIONS[a].icon}
                  title={ACTIONS[a].label}
                  aria-label={`${ACTIONS[a].label} ${u.email}`}
                  className={a === "suspend" ? "px-2 hover:text-bad" : "px-2"}
                  onClick={() => setPending({ user: u, action: a })}
                />
              ))}
            </div>
          );
        },
      },
    ],
    [me?.id],
  );

  const act = pending && ACTIONS[pending.action];
  return (
    <>
      <PageHeader title="User" description="Klik nama user untuk melihat plan dan kuotanya." />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <SearchInput value={list.search} onChange={list.setSearch} placeholder="Cari nama atau email..." />
          <FilterTabs value={list.status} onChange={list.setStatus} options={STATUS_OPTIONS} />
        </div>
        <DataTable
          columns={columns}
          data={query.data?.data}
          query={query}
          page={list.page}
          perPage={list.perPage}
          total={query.data?.meta?.total}
          onPageChange={list.setPage}
          onPerPageChange={list.setPerPage}
          emptyTitle={list.q || list.status ? "Tidak ada user yang cocok" : "Belum ada user"}
          emptyDescription={list.q || list.status ? "Coba ubah kata kunci atau filter status." : undefined}
        />
      </Card>

      <ConfirmDialog
        open={!!pending}
        title={act ? `${act.label}?` : ""}
        message={act?.message(pending.user)}
        confirmLabel={act?.label}
        tone={act?.tone}
        loading={mutation.isPending}
        onConfirm={() => mutation.mutate(pending)}
        onClose={() => setPending(null)}
      />
    </>
  );
}
