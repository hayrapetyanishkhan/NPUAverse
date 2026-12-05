import { useState } from 'react'
import { useFeedback } from './feedback-context.js'

export default function AdminAcademicSection({
  departments,
  subjects,
  groups,
  assignments,
  lecturers,
  onChange,
}) {
  const { askConfirm } = useFeedback()
  const [departmentName, setDepartmentName] = useState('')
  const [subjectName, setSubjectName] = useState('')
  const [groupName, setGroupName] = useState('')
  const [groupDepartmentId, setGroupDepartmentId] = useState('')
  const [assignment, setAssignment] = useState({ groupId: '', subjectId: '', lecturerUserId: '' })

  async function add(event, path, body, reset) {
    event.preventDefault()
    if (await onChange(path, 'POST', body)) reset()
  }

  async function remove(path, label) {
    if (await askConfirm(`Remove ${label}?`, { label: 'Remove' })) onChange(path, 'DELETE')
  }

  return (
    <div className="config-section admin-academic-section">
      <h3>Platform Data Management</h3>

      <div className="admin-academic-grid">
        <div>
          <h4>Departments</h4>
          <div className="config-list">
            {departments.map((department) => (
              <div key={department.id} className="config-list-item">
                <span>{department.name}</span>
                <button
                  type="button"
                  className="action-btn remove-btn small"
                  onClick={() =>
                    remove(`departments/${department.id}`, `department "${department.name}"`)
                  }
                >
                  Remove
                </button>
              </div>
            ))}
            <form
              className="config-add-item"
              onSubmit={(event) =>
                add(event, 'departments', { name: departmentName.trim() }, () =>
                  setDepartmentName(''),
                )
              }
            >
              <input
                className="config-input"
                aria-label="New department name"
                placeholder="Add new department..."
                value={departmentName}
                onChange={(event) => setDepartmentName(event.target.value)}
                required
              />
              <button type="submit" className="action-btn add-btn">
                Add
              </button>
            </form>
          </div>
        </div>

        <div>
          <h4>Subjects</h4>
          <div className="config-list">
            {subjects.map((subject) => (
              <div key={subject.id} className="config-list-item">
                <span>{subject.name}</span>
                <button
                  type="button"
                  className="action-btn remove-btn small"
                  onClick={() => remove(`subjects/${subject.id}`, `subject "${subject.name}"`)}
                >
                  Remove
                </button>
              </div>
            ))}
            <form
              className="config-add-item"
              onSubmit={(event) =>
                add(event, 'subjects', { name: subjectName.trim() }, () => setSubjectName(''))
              }
            >
              <input
                className="config-input"
                aria-label="New subject name"
                placeholder="Add new subject..."
                value={subjectName}
                onChange={(event) => setSubjectName(event.target.value)}
                required
              />
              <button type="submit" className="action-btn add-btn">
                Add
              </button>
            </form>
          </div>
        </div>

        <div>
          <h4>Group Numbers</h4>
          <div className="config-list">
            {groups.map((group) => (
              <div key={group.id} className="config-list-item">
                <span>
                  {group.name} · {group.departmentName}
                </span>
                <button
                  type="button"
                  className="action-btn remove-btn small"
                  onClick={() => remove(`groups/${group.id}`, `group "${group.name}"`)}
                >
                  Remove
                </button>
              </div>
            ))}
            <form
              className="config-add-item admin-academic-form"
              onSubmit={(event) =>
                add(
                  event,
                  'groups',
                  { name: groupName.trim(), departmentId: Number(groupDepartmentId) },
                  () => {
                    setGroupName('')
                    setGroupDepartmentId('')
                  },
                )
              }
            >
              <input
                className="config-input"
                aria-label="New group name"
                placeholder="Add new group..."
                value={groupName}
                onChange={(event) => setGroupName(event.target.value)}
                required
              />
              <select
                className="config-input"
                aria-label="Group department"
                value={groupDepartmentId}
                onChange={(event) => setGroupDepartmentId(event.target.value)}
                required
              >
                <option value="">Choose department</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
              <button type="submit" className="action-btn add-btn">
                Add
              </button>
            </form>
          </div>
        </div>
      </div>

      <h4>Teaching Assignments</h4>
      <div className="config-list">
        {assignments.map((item) => (
          <div key={item.id} className="config-list-item">
            <span>
              {item.subjectName} · {item.groupName} · {item.lecturerName}
            </span>
            <button
              type="button"
              className="action-btn remove-btn small"
              onClick={() => remove(`teaching-assignments/${item.id}`, 'teaching assignment')}
            >
              Remove
            </button>
          </div>
        ))}
        <form
          className="config-add-item admin-academic-form"
          onSubmit={(event) =>
            add(
              event,
              'teaching-assignments',
              {
                groupId: Number(assignment.groupId),
                subjectId: Number(assignment.subjectId),
                lecturerUserId: Number(assignment.lecturerUserId),
              },
              () => setAssignment({ groupId: '', subjectId: '', lecturerUserId: '' }),
            )
          }
        >
          <select
            className="config-input"
            aria-label="Teaching assignment group"
            value={assignment.groupId}
            onChange={(event) => setAssignment({ ...assignment, groupId: event.target.value })}
            required
          >
            <option value="">Choose group</option>
            {groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
              </option>
            ))}
          </select>
          <select
            className="config-input"
            aria-label="Teaching assignment subject"
            value={assignment.subjectId}
            onChange={(event) => setAssignment({ ...assignment, subjectId: event.target.value })}
            required
          >
            <option value="">Choose subject</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
          <select
            className="config-input"
            aria-label="Teaching assignment lecturer"
            value={assignment.lecturerUserId}
            onChange={(event) =>
              setAssignment({ ...assignment, lecturerUserId: event.target.value })
            }
            required
          >
            <option value="">Choose lecturer</option>
            {lecturers.map((lecturer) => (
              <option key={lecturer.id} value={lecturer.id}>
                {lecturer.name} {lecturer.surname} ({lecturer.email})
              </option>
            ))}
          </select>
          <button type="submit" className="action-btn add-btn">
            Add
          </button>
        </form>
      </div>
    </div>
  )
}
