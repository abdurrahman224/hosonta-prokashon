import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import {
  authorApplicationsUpdated,
  dailyFollowUpBatchAssigned,
  fetchModeratorDashboardData,
  followUpLogCreated,
  followUpSettingsSaved,
  magazinesUpdated,
  moderationActivityAdded,
  moderationMessagesUpdated,
  selectModeratorDashboard,
  userFollowUpAssigned,
} from './moderatorSlice'

export function useModerator() {
  const dispatch = useDispatch()
  const moderatorState = useSelector(selectModeratorDashboard)

  const refreshModeratorData = useCallback(
    () => dispatch(fetchModeratorDashboardData()),
    [dispatch],
  )

  const updateApplications = useCallback(
    (nextApplications) => dispatch(authorApplicationsUpdated(nextApplications)),
    [dispatch],
  )

  const updateMagazines = useCallback(
    (nextMagazines) => dispatch(magazinesUpdated(nextMagazines)),
    [dispatch],
  )

  const updateMessages = useCallback(
    (nextMessages) => dispatch(moderationMessagesUpdated(nextMessages)),
    [dispatch],
  )

  const recordActivity = useCallback(
    (entry) => dispatch(moderationActivityAdded(entry)),
    [dispatch],
  )

  const saveFollowUpConfig = useCallback(
    (settings) => dispatch(followUpSettingsSaved(settings)),
    [dispatch],
  )

  const assignFollowUp = useCallback(
    (payload) => dispatch(userFollowUpAssigned(payload)),
    [dispatch],
  )

  const assignDailyBatch = useCallback(
    (payload) => dispatch(dailyFollowUpBatchAssigned(payload)),
    [dispatch],
  )

  const createFollowUpLog = useCallback(
    (payload) => dispatch(followUpLogCreated(payload)),
    [dispatch],
  )

  return useMemo(
    () => ({
      ...moderatorState,
      refreshModeratorData,
      updateApplications,
      updateMagazines,
      updateMessages,
      recordActivity,
      saveFollowUpConfig,
      assignFollowUp,
      assignDailyBatch,
      createFollowUpLog,
    }),
    [
      assignDailyBatch,
      assignFollowUp,
      createFollowUpLog,
      moderatorState,
      recordActivity,
      refreshModeratorData,
      saveFollowUpConfig,
      updateApplications,
      updateMagazines,
      updateMessages,
    ],
  )
}

export default useModerator
