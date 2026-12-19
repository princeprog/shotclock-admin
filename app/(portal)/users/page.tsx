'use client'
import { useState } from 'react'
import { Directory } from '@/components/directory'
import { Heading, Modal, Panel, Blank, Result, Status, DateStamp } from '@/components/common'
import { OrgLink } from '@/components/records'
import { useResource } from '@/lib/client'
import type { User, UserDetail } from '@/lib/models'

function UserDrawer({ id, close }: { id: string; close: () => void }) {
  const query = useResource<UserDetail>('users/' + id)
  return (
    <Modal title="User details" side="right" close={close}>
      <Result query={query}>
        {(user) => (
          <div className="grid gap-5">
            <div className="grid justify-items-start gap-1">
              <h2>{user.name || 'No name provided'}</h2>
              {user.email}
              <Status value={user.emailVerified ? 'verified' : 'unverified'} />
              <small>
                Joined <DateStamp value={user.createdAt} />
              </small>
            </div>
            <Panel title="Organizations owned">
              {user.organizations.length ? (
                <ul className="rows">
                  {user.organizations.map((org) => (
                    <li key={org.id}>
                      <OrgLink {...org} />
                    </li>
                  ))}
                </ul>
              ) : (
                <Blank>No organizations owned</Blank>
              )}
            </Panel>
            <Panel title="Organization admin access">
              {user.administrations.length ? (
                <ul className="rows">
                  {user.administrations.map((org) => (
                    <li key={org.id}>
                      <OrgLink {...org} />
                    </li>
                  ))}
                </ul>
              ) : (
                <Blank>No administrator assignments</Blank>
              )}
            </Panel>
            <Panel title="Scorekeeping access">
              {user.leagues.length ? (
                <ul className="rows">
                  {user.leagues.map((league) => (
                    <li key={league.id}>
                      <div>
                        {league.name}
                        <small>{league.organizationName}</small>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <Blank>No league assignments</Blank>
              )}
            </Panel>
          </div>
        )}
      </Result>
    </Modal>
  )
}
export default function Users() {
  const [id, setId] = useState('')
  return (
    <>
      <Heading
        title="Users"
        description="View accounts, organization roles and scorekeeping assignments."
      />
      <Directory<User>
        resource="users"
        title="Users"
        columns={[
          [
            'User',
            (user) => (
              <button
                className="text-link text-left"
                aria-haspopup="dialog"
                onClick={() => setId(user.id)}
              >
                {user.name || user.email}
                {user.name && <small>{user.email}</small>}
              </button>
            ),
          ],
          ['Email', (user) => <Status value={user.emailVerified ? 'verified' : 'unverified'} />],
          ['Organizations owned', (user) => user.organizationCount],
          ['Admin roles', (user) => user.administratorCount],
          ['Scorekeeper assignments', (user) => user.scorekeeperCount],
          ['Joined', (user) => <DateStamp value={user.createdAt} />],
        ]}
      />
      {id && <UserDrawer id={id} close={() => setId('')} />}
    </>
  )
}
