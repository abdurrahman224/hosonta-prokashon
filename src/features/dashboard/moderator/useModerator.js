import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import {
  dailyFollowUpBatchAssigned,
  fetchAuthorApplications,
  fetchModeratorDashboardData,
  followUpLogCreated,
  followUpSettingsSaved,
  magazinesUpdated,
  moderationActivityAdded,
  moderationMessagesUpdated,
  reviewAuthorApplication,
  selectModeratorDashboard,
  userFollowUpAssigned,
} from './moderatorSlice'

export function useModerator() {
  const dispatch = useDispatch()
  const moderatorState = useSelector(selectModeratorDashboard)

  const loadAuthorApplications = useCallback(
    (params) => dispatch(fetchAuthorApplications(params)).unwrap(),
    [dispatch],
  )

  const reviewApplication = useCallback(
    ({ id, status, reviewNote = '' }) =>
      dispatch(reviewAuthorApplication({ id, status, reviewNote })).unwrap(),
    [dispatch],
  )

  const refreshModeratorData = useCallback(
    () => dispatch(fetchModeratorDashboardData()),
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
      loadAuthorApplications,
      reviewApplication,
      refreshModeratorData,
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
      loadAuthorApplications,
      moderatorState,
      recordActivity,
      refreshModeratorData,
      reviewApplication,
      saveFollowUpConfig,
      updateMagazines,
      updateMessages,
    ],
  )
}

export default useModerator
