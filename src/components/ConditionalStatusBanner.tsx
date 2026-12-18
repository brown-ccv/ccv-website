"use client"

import React from "react"
import { usePathname } from "next/navigation"
import { StatusBanner } from "@/components/StatusBanner"
import { ButtonLink } from "@/components/button/ButtonLink"

import type { GitHubIssue } from "@/types/api-types"

function useGetIssues(revalidateIntervalMs = 120 * 1000) {
  const [issues, setIssues] = React.useState<undefined | GitHubIssue[]>(
    undefined
  )

  const updateIssues = React.useCallback(async () => {
    const response = await fetch("/api/status")
    if (response.status !== 200) return []
    const data = await response.json()
    // Todo: validate data as GitHubIssue
    setIssues(data as GitHubIssue[])
  }, [setIssues])

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    updateIssues()
    const intervalId = setInterval(() => updateIssues(), revalidateIntervalMs)
    return () => clearInterval(intervalId)
  }, [revalidateIntervalMs, updateIssues])

  return issues
}

export function ConditionalStatusBanner() {
  const pathname = usePathname()

  // Fetch Issues
  const issues = useGetIssues()

  // Only show on home page
  if (pathname !== "/" || issues === undefined) {
    return null
  }

  return (
    <StatusBanner isOperational={issues.length === 0}>
      <div className="flex flex-row items-center justify-center gap-2 text-sm sm:gap-4">
        {issues.length > 0 ? (
          <>
            <p className="sm:text-md">
              <strong>Service Disruption:</strong>{" "}
              {issues.map(({ name }) => name).join(", ")}
            </p>
            <ButtonLink
              href={"https://status.ccv.brown.edu/"}
              variant="unstyled"
              size="sm"
              className="bg-red-university text-white hover:bg-white hover:text-red-university"
            >
              View Incidents
            </ButtonLink>
          </>
        ) : (
          <>
            <p className="text-center sm:text-left sm:text-lg">
              All Services Operational
            </p>
            <ButtonLink
              href={"https://status.ccv.brown.edu/"}
              variant="secondary_filled"
              size="sm"
            >
              View Status
            </ButtonLink>
          </>
        )}
      </div>
    </StatusBanner>
  )
}
