import { useQuery } from "@tanstack/react-query";
import { getRefScanAllowance } from "@/api/refScans";
import { useAuth } from "@/frontend/features/auth/hooks/useAuth";
import { proKeys } from "../queryKeys";

/** The signed-in user's ref scans left, counted by the database (undefined
 *  for guests and until it's loaded). */
export function useRefScans() {
  const userId = useAuth().session?.user.id ?? null;
  return useQuery({ queryKey: proKeys.refScans(userId ?? ""), queryFn: getRefScanAllowance, enabled: !!userId, staleTime: 0 });
}
