export default function MemberStatusBadge({ member }) {
  let label = 'Đang hoạt động';
  let style = 'bg-emerald-50 text-emerald-700';
  if (member?.accountStatus === 2) {
    label = 'Bị khóa';
    style = 'bg-rose-50 text-rose-700';
  } else if (member?.temporarilyLocked) {
    label = 'Tạm khóa';
    style = 'bg-amber-50 text-amber-700';
  }

  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${style}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}
