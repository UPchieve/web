import { beforeEach, describe, expect, it, vi } from 'vitest'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useUserStore } from '@/stores/user'
import NetworkService from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import {
  networkErrorFromServer,
  networkFailure,
} from '../helpers/network-error'

describe('`user` store', () => {
  const baseUser = {
    id: '123',
    userType: 'volunteer',
    createdAt: new Date(),
    pastSessions: [],
    banType: null,
    isTestUser: false,
    roleContext: {
      roles: ['volunteer', 'student', 'teacher'],
    },
    occupation: ['High school student'],
    isSchoolPartner: true,
    schoolName: 'Test School',
    schoolId: 'school-123',
    isOnboarded: false,
    isApproved: false,
    certifications: [],
    gradeLevel: '8th',
    usesClever: false,
    usesGoogle: true,
  }

  const getStore = (user: Record<string, unknown> = {}) => {
    useUserStore().setUser({ ...baseUser, ...user })
    return useUserStore()
  }

  describe('getUserPropsForAnalytics', () => {
    it.each([
      [
        {
          studentPartnerOrg: 'student-org',
        },
        'student-org',
      ],
      [{ volunteerPartnerOrg: 'vol-org' }, 'vol-org'],
      [
        { volunteerPartnerOrg: null, studentPartnerOrg: 'student-org' },
        'student-org',
      ],
    ])(
      'Correctly sets partner for users who have both the student and volunteer roles',
      (user, expectedOrg) => {
        const actual = getStore(user).getUserPropsForAnalytics()
        expect(actual).toEqual(
          expect.objectContaining({
            partner: expectedOrg,
          })
        )
      }
    )

    it('Has no partner', () => {
      const actual = getStore({
        volunteerPartnerOrg: null,
        studentPartnerOrg: undefined,
      }).getUserPropsForAnalytics()
      expect(Object.prototype.hasOwnProperty.call(actual, 'partner')).toEqual(
        false
      )
    })

    it('Omits school partner props when the school is not a partner', () => {
      const actual = getStore({
        isSchoolPartner: false,
      }).getUserPropsForAnalytics()
      expect(actual).not.toHaveProperty('schoolPartner')
      expect(actual).not.toHaveProperty('partnerSchoolId')
      expect(actual).not.toHaveProperty('partnerSchoolName')
    })

    it('Includes props from different roles', () => {
      const actual = getStore({
        roleContext: { roles: ['student', 'teacher', 'volunteer'] },
      }).getUserPropsForAnalytics()
      expect(actual).toEqual(
        expect.objectContaining({
          // Common fields
          ucId: baseUser.id,
          userType: baseUser.userType,
          createdAt: baseUser.createdAt,
          totalSessions: baseUser.pastSessions.length,
          banType: baseUser.banType,
          isTestUser: baseUser.isTestUser,
          hasStudentRole: true,
          hasVolunteerRole: true,
          hasTeacherRole: true,
          occupation: baseUser.occupation[0],

          // Student-specific fields
          schoolPartner: baseUser.schoolName,
          partnerSchoolId: baseUser.schoolId,
          partnerSchoolName: baseUser.schoolName,
          gradeLevel: baseUser.gradeLevel,

          // Volunteer-specific fields
          onboarded: baseUser.isOnboarded,
          approved: baseUser.isApproved,
          hasSubjectCertification: false,
        })
      )
    })

    it('Sets sessionsAsTutor for coaches only', () => {
      const propsFor = (roles: string[], sessionsAsTutor: number) =>
        getStore({
          roleContext: { roles },
          sessionsAsTutor,
        }).getUserPropsForAnalytics()
      expect(propsFor(['volunteer'], 4).sessionsAsTutor).toBe(4)
      expect(propsFor(['student'], 4)).not.toHaveProperty('sessionsAsTutor')
    })

    it('Sets certification properties', () => {
      const actual = getStore({
        volunteerPartnerOrg: null,
        studentPartnerOrg: undefined,
        certifications: {
          upchieve101: {
            passed: true,
          },
          prealgebra: {
            passed: true,
          },
        },
      }).getUserPropsForAnalytics()
      expect(actual).toEqual(
        expect.objectContaining({
          prealgebra: true,
          upchieve101: true,
          certifications: ['upchieve101', 'prealgebra'],
        })
      )
    })
  })

  describe('hasCertification', () => {
    it('Returns whether the user has the given certification (and it is passed)', () => {
      const store = getStore({
        certifications: {
          algebraOne: { passed: true },
          dei: { passed: false },
        },
      })
      expect(store.hasCertification('algebraOne')).toEqual(true)
      expect(store.hasCertification('dei')).toEqual(false)
    })
  })

  describe('hasASubjectCertification', () => {
    it('Does not return true if all certs are non-subject certs', () => {
      const store = getStore({
        certifications: {
          coachingStrategies: { passed: true },
          academicIntegrity: { passed: true },
          dei: { passed: true },
          communitySafety: { passed: true },
          upchieve101: { passed: true },
        },
      })
      expect(store.hasASubjectCertification).toEqual(false)
    })

    it('Returns true if there is at least one passed subject certification', () => {
      const store = getStore({
        certifications: {
          coachingStrategies: { passed: true },
          academicIntegrity: { passed: true },
          dei: { passed: true },
          communitySafety: { passed: true },
          upchieve101: { passed: true },
          algebraOne: { passed: true },
        },
      })
      expect(store.hasASubjectCertification).toEqual(true)
    })

    it('Returns false if there is a subject cert but it has not been passed', () => {
      const store = getStore({
        certifications: {
          coachingStrategies: { passed: true },
          academicIntegrity: { passed: true },
          dei: { passed: true },
          communitySafety: { passed: true },
          upchieve101: { passed: true },
          algebraOne: { passed: false },
        },
      })
      expect(store.hasASubjectCertification).toEqual(false)
    })
  })

  describe('hasExistingStudentSchool', () => {
    it('Returns true when a user with the student role has a student school', () => {
      const store = getStore({ studentSchoolId: 'school-abc' })
      expect(store.hasExistingStudentSchool).toEqual(true)
    })

    it('Returns false when the user has the student role but no student school', () => {
      const store = getStore()
      expect(store.hasExistingStudentSchool).toEqual(false)
    })

    it('Returns false when the user does not have the student role', () => {
      const store = getStore({
        roleContext: { roles: ['volunteer'] },
        studentSchoolId: 'school-abc',
      })
      expect(store.hasExistingStudentSchool).toEqual(false)
    })
  })

  describe('shouldForceStudentMode', () => {
    it('returns true for a blocked dual-role user in volunteer mode', () => {
      useFeatureFlagsStore().toggleFlags[
        POSTHOG_FEATURE_FLAGS.BLOCK_STUDENT_COACH_MODE
      ] = true
      const store = getStore({
        userType: 'volunteer',
        roleContext: { roles: ['student', 'volunteer'] },
      })
      expect(store.shouldForceStudentMode).toBe(true)
    })
  })

  describe('addToUser', () => {
    it('Adds new top level user prop', () => {
      const store = getStore({ someProp: 'someValue' })
      expect(store.user).toEqual(
        expect.objectContaining({ someProp: 'someValue' })
      )
      store.addToUser({
        anotherProp: 'anotherValue',
      })
      expect(store.user).toEqual(
        expect.objectContaining({
          someProp: 'someValue',
          anotherProp: 'anotherValue',
        })
      )
    })

    it('Updates existing top level user prop', () => {
      const store = getStore({ someProp: 'someValue' })
      expect(store.user).toEqual(
        expect.objectContaining({ someProp: 'someValue' })
      )
      store.addToUser({
        someProp: 'newValue',
      })
      expect(store.user).toEqual(
        expect.objectContaining({ someProp: 'newValue' })
      )
    })

    it('Reassigns nested property to the given value', () => {
      const store = getStore({ someProp: { keyA: 0 } })
      expect(store.user).toEqual(
        expect.objectContaining({ someProp: { keyA: 0 } })
      )
      store.addToUser({
        someProp: {
          keyB: 1,
          keyC: 2,
        },
      })
      expect(store.user).toEqual(
        expect.objectContaining({
          someProp: {
            keyB: 1,
            keyC: 2,
          },
        })
      )
    })
  })

  describe('addCertification', () => {
    it('Overrides an existing certification or adds a new one', async () => {
      const store = getStore({
        certifications: {
          algebraOne: {
            passed: false,
            tries: 1,
          },
        },
      })

      store.addCertification({
        certificationName: 'algebraOne',
        certificationInfo: {
          passed: true,
          tries: 2,
        },
      })
      const updated = store.user.certifications
      expect(updated).toEqual({
        algebraOne: {
          passed: true,
          tries: 2,
        },
      })
    })

    it('Adds a new certification', async () => {
      const store = getStore({
        certifications: {
          algebraOne: {
            passed: false,
            tries: 1,
          },
        },
      })

      store.addCertification({
        certificationName: 'dei',
        certificationInfo: {
          passed: true,
          tries: 2,
        },
      })
      const updated = store.user.certifications
      expect(updated).toEqual({
        algebraOne: {
          passed: false,
          tries: 1,
        },
        dei: {
          passed: true,
          tries: 2,
        },
      })
    })
  })

  describe('fetchUser', () => {
    beforeEach(() => {
      vi.spyOn(LoggerService, 'noticeError').mockImplementation(() => {})
    })

    it('replaces the user with the fetched one', async () => {
      vi.spyOn(NetworkService, 'user').mockResolvedValue({
        user: { ...baseUser, firstname: 'Fetched' },
      } as never)
      const store = getStore()

      await store.fetchUser()

      expect(store.user.firstname).toBe('Fetched')
    })

    it('clears the user and rethrows on a 401', async () => {
      const err = networkErrorFromServer(401, {})
      vi.spyOn(NetworkService, 'user').mockRejectedValue(err)
      const store = getStore()

      await expect(store.fetchUser()).rejects.toBe(err)

      expect(store.user).toEqual({})
    })

    it.each([
      ['a 400', networkErrorFromServer(400, {})],
      ['a 403', networkErrorFromServer(403, {})],
      ['a 500', networkErrorFromServer(500, {})],
      ['a network error with no response', networkFailure()],
    ])('keeps the current user and rethrows on %s', async (_label, err) => {
      vi.spyOn(NetworkService, 'user').mockRejectedValue(err)
      const store = getStore()

      await expect(store.fetchUser()).rejects.toBe(err)

      expect(store.user).toEqual(expect.objectContaining({ id: baseUser.id }))
      expect(store.isAuthenticated).toBe(true)
    })
  })
})
